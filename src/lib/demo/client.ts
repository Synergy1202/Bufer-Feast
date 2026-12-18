import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import { demoDb, type Row } from "./db";
import { demoFileUrl, removeDemoFiles, saveDemoFile } from "./storage";

// A small stand-in for the Supabase client, covering the query methods this
// app uses. Data lives in server memory (see ./db.ts). It ignores row-level
// security, so every query must filter by owner itself, as the app's do.

type Result = { data: unknown; error: { message: string } | null; count?: number | null };
type Filter = (row: Row) => boolean;

/** Splits "a, b(c, d), e" at top-level commas. */
function splitTopLevel(text: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of text) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (character === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += character;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

type Field =
  | { kind: "all" }
  | { kind: "column"; alias: string; column: string }
  | { kind: "relation"; alias: string; table: string; fields: Field[] };

function parseSelect(columns: string): Field[] {
  return splitTopLevel(columns.replace(/\s+/g, " ")).map((part): Field => {
    if (part === "*") return { kind: "all" };
    const relation = part.match(/^(?:(\w+):)?\s*(\w+)(?:!\w+)?\s*\((.*)\)$/);
    if (relation) {
      return {
        kind: "relation",
        alias: relation[1] ?? relation[2],
        table: relation[2],
        fields: parseSelect(relation[3]),
      };
    }
    const [alias, column] = part.includes(":")
      ? part.split(":").map((value) => value.trim())
      : [part, part];
    return { kind: "column", alias, column };
  });
}

/** orders → order_id, menus → menu_id: how child rows point at a parent. */
function foreignKey(parentTable: string) {
  return `${parentTable.replace(/s$/, "")}_id`;
}

function project(table: string, row: Row, fields: Field[]): Row {
  const out: Row = {};
  for (const field of fields) {
    if (field.kind === "all") Object.assign(out, row);
    else if (field.kind === "column") out[field.alias] = row[field.column] ?? null;
    else {
      const key = foreignKey(table);
      const children = demoDb()
        .read(field.table)
        .filter((child) => child[key] === row.id);
      out[field.alias] = children.map((child) =>
        project(field.table, child, field.fields),
      );
    }
  }
  return out;
}

/** Numbers by value, everything else (ISO dates included) as text. */
function compare(a: unknown, b: unknown) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  const left = String(a);
  const right = String(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private sorts: { column: string; ascending: boolean; nullsFirst: boolean }[] = [];
  private max: number | null = null;
  private fields: Field[] | null = null;
  private countOnly = false;
  private wantCount = false;
  private mode: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: Row[] = [];
  private changes: Row = {};
  private conflict = "id";
  private one: "single" | "maybe" | null = null;

  constructor(private table: string) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    this.fields = parseSelect(columns);
    if (options?.count) this.wantCount = true;
    if (options?.head) this.countOnly = true;
    return this;
  }
  insert(values: Row | Row[]) {
    this.mode = "insert";
    this.payload = Array.isArray(values) ? values : [values];
    return this;
  }
  upsert(values: Row | Row[], options?: { onConflict?: string }) {
    this.mode = "upsert";
    this.payload = Array.isArray(values) ? values : [values];
    this.conflict = options?.onConflict ?? "id";
    return this;
  }
  update(values: Row) {
    this.mode = "update";
    this.changes = values;
    return this;
  }
  delete() {
    this.mode = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  neq(column: string, value: unknown) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((row) => values.includes(row[column]));
    return this;
  }
  is(column: string, value: unknown) {
    this.filters.push((row) => (row[column] ?? null) === value);
    return this;
  }
  gt(column: string, value: unknown) {
    this.filters.push((row) => row[column] != null && compare(row[column], value) > 0);
    return this;
  }
  gte(column: string, value: unknown) {
    this.filters.push((row) => row[column] != null && compare(row[column], value) >= 0);
    return this;
  }
  lt(column: string, value: unknown) {
    this.filters.push((row) => row[column] != null && compare(row[column], value) < 0);
    return this;
  }
  lte(column: string, value: unknown) {
    this.filters.push((row) => row[column] != null && compare(row[column], value) <= 0);
    return this;
  }
  ilike(column: string, pattern: string) {
    const regex = new RegExp(
      `^${pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*")}$`,
      "i",
    );
    this.filters.push((row) => regex.test(String(row[column] ?? "")));
    return this;
  }
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.sorts.push({
      column,
      ascending: options?.ascending ?? true,
      nullsFirst: options?.nullsFirst ?? false,
    });
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }
  abortSignal() {
    return this;
  }

  private matching() {
    return demoDb()
      .read(this.table)
      .filter((row) => this.filters.every((filter) => filter(row)));
  }

  private run(): Result {
    const db = demoDb();
    let rows: Row[];
    if (this.mode === "insert") rows = db.insert(this.table, this.payload);
    else if (this.mode === "upsert") rows = db.upsert(this.table, this.payload, this.conflict);
    else if (this.mode === "update") rows = db.update(this.table, this.matching(), this.changes);
    else if (this.mode === "delete") rows = db.remove(this.table, this.matching());
    else rows = this.matching();

    // Writes only return rows when .select() was chained, like Supabase.
    if (this.mode !== "select" && !this.fields) {
      return { data: null, error: null, count: null };
    }

    for (const sort of [...this.sorts].reverse()) {
      rows = [...rows].sort((a, b) => {
        const left = a[sort.column];
        const right = b[sort.column];
        const leftNull = left === null || left === undefined;
        const rightNull = right === null || right === undefined;
        if (leftNull || rightNull) {
          if (leftNull && rightNull) return 0;
          return (leftNull ? -1 : 1) * (sort.nullsFirst ? 1 : -1);
        }
        const order = compare(left, right);
        return sort.ascending ? order : -order;
      });
    }
    const count = rows.length;
    if (this.max !== null) rows = rows.slice(0, this.max);
    const data = rows.map((row) => project(this.table, row, this.fields ?? [{ kind: "all" }]));

    if (this.countOnly) return { data: null, error: null, count };
    if (this.one) {
      if (data.length > 1 && this.one === "single") {
        return { data: null, error: { message: "More than one row returned" } };
      }
      if (data.length === 0 && this.one === "single") {
        return { data: null, error: { message: "No rows returned" } };
      }
      return { data: data[0] ?? null, error: null };
    }
    return { data, error: null, count: this.wantCount ? count : null };
  }

  // biome-ignore lint/suspicious/noThenProperty: awaited like Supabase's own query builder.
  then<A = Result, B = never>(
    resolve?: ((value: Result) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    let result: Result;
    try {
      result = this.run();
    } catch (error) {
      result = { data: null, error: { message: error instanceof Error ? error.message : "Demo query failed" } };
    }
    return Promise.resolve(result).then(resolve, reject);
  }
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const radians = (value: number) => (value * Math.PI) / 180;
  const a =
    Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const notInDemo = {
  data: { user: null, session: null },
  error: { message: "Not available in demo mode. Use the demo accounts on the sign-in page.", status: 400 },
};

/**
 * @param userId the signed-in demo account, used by auth.getUser().
 */
export function demoClient(userId: string | null = null): SupabaseClient {
  const client = {
    from: (table: string) => new Query(table),
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (name !== "kitchen_distances") {
        return { data: null, error: { message: `Demo mode has no ${name} function` } };
      }
      const latitude = Number(args.p_latitude);
      const longitude = Number(args.p_longitude);
      const kitchens = demoDb()
        .read("profiles")
        .filter((row) => row.role === "vendor" && isApprovedVendorStatus(row.status as string))
        .filter((row) => !args.p_vendor_id || row.id === args.p_vendor_id)
        .filter((row) => typeof row.location_latitude === "number");
      return {
        data: kitchens.map((row) => {
          const km = distanceKm(latitude, longitude, row.location_latitude as number, row.location_longitude as number);
          return {
            vendor_id: row.id,
            distance_km: Math.round(km * 10) / 10,
            delivers: km <= Number(row.delivery_radius_km ?? 15),
          };
        }),
        error: null,
      };
    },
    storage: {
      from: (bucket: string) => ({
        // Pictures in public buckets are kept in memory (see ./storage.ts);
        // private documents are accepted but not kept.
        upload: async (path: string, body: unknown, options?: { contentType?: string }) => {
          await saveDemoFile(bucket, path, body, options?.contentType);
          return { data: { path }, error: null };
        },
        remove: async (paths: string[]) => {
          removeDemoFiles(bucket, paths);
          return { data: [], error: null };
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: demoFileUrl(bucket, path) } }),
        createSignedUrl: async () => ({ data: { signedUrl: "" }, error: { message: "Documents aren't kept in demo mode" } }),
      }),
    },
    auth: {
      getUser: async () => {
        const user = userId ? demoDb().read("users").find((row) => row.id === userId) : null;
        return user
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { message: "Not signed in", status: 401 } };
      },
      getSession: async () => ({ data: { session: null }, error: null }),
      signUp: async ({ email, options }: { email: string; options?: { data?: Row } }) => {
        const db = demoDb();
        const existing = db.read("users").find((row) => row.email === email.toLowerCase());
        if (existing) {
          return { data: { user: { ...existing, identities: [] }, session: null }, error: null };
        }
        const [user] = db.insert("users", [
          { email: email.toLowerCase(), user_metadata: options?.data ?? {}, identities: [{}] },
        ]);
        return { data: { user, session: null }, error: null };
      },
      signInWithPassword: async () => notInDemo,
      signInWithOAuth: async () => notInDemo,
      signOut: async () => ({ error: null }),
      resend: async () => notInDemo,
      verifyOtp: async () => notInDemo,
      exchangeCodeForSession: async () => notInDemo,
      resetPasswordForEmail: async () => notInDemo,
      updateUser: async (changes: Row) => {
        if (!userId) return notInDemo;
        const db = demoDb();
        const rows = db.read("users").filter((row) => row.id === userId);
        const [user] = db.update("users", rows, changes);
        return { data: { user }, error: null };
      },
      admin: {
        getUserById: async (id: string) => {
          const user = demoDb().read("users").find((row) => row.id === id) ?? null;
          return { data: { user }, error: user ? null : { message: "User not found" } };
        },
        deleteUser: async (id: string) => {
          const db = demoDb();
          db.remove("users", db.read("users").filter((row) => row.id === id));
          return { data: {}, error: null };
        },
      },
    },
  };
  return client as unknown as SupabaseClient;
}
