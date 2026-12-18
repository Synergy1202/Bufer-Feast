import "server-only";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import { demoSeed } from "./seed";

export type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

// Kept on globalThis so every part of the server (pages, actions, route
// handlers) shares one copy, and it survives hot reloads in development.
// It is lost when the server restarts, which resets the demo.
const store = globalThis as typeof globalThis & { __buferDemoTables?: Tables };

/** Read-only views, computed from the tables like the real database does. */
const VIEWS: Record<string, (tables: Tables) => Row[]> = {
  public_vendor_profiles: (tables) =>
    (tables.profiles ?? [])
      .filter((row) => row.role === "vendor" && isApprovedVendorStatus(row.status as string))
      .map((row) => ({
        id: row.id,
        display_name: row.business_name ?? row.full_name,
        vendor_type: row.vendor_type ?? null,
        location: row.location ?? null,
        is_open: row.is_open ?? true,
        opening_hours: row.opening_hours ?? null,
        status: row.status,
      })),
  // Mirrors supabase/migrations/202612180001_vendor_logos.sql.
  public_vendor_logos: (tables) =>
    (tables.profiles ?? [])
      .filter(
        (row) =>
          row.role === "vendor" &&
          isApprovedVendorStatus(row.status as string) &&
          row.logo_url,
      )
      .map((row) => ({ id: row.id, logo_url: row.logo_url })),
};

function tables(): Tables {
  if (!store.__buferDemoTables) store.__buferDemoTables = demoSeed();
  return store.__buferDemoTables;
}

function copy<T>(value: T): T {
  return structuredClone(value);
}

export function demoDb() {
  return {
    /** Copies of the rows, so callers can't change the store by accident. */
    read(table: string): Row[] {
      const view = VIEWS[table];
      return copy(view ? view(tables()) : (tables()[table] ?? []));
    },
    insert(table: string, rows: Row[]): Row[] {
      if (VIEWS[table]) throw new Error(`${table} is read-only`);
      const now = new Date().toISOString();
      const created = rows.map((row) => ({
        id: crypto.randomUUID(),
        created_at: now,
        ...copy(row),
      }));
      tables()[table] = [...(tables()[table] ?? []), ...created];
      return copy(created);
    },
    upsert(table: string, rows: Row[], conflict: string): Row[] {
      const keys = conflict.split(",").map((key) => key.trim());
      const saved: Row[] = [];
      for (const row of rows) {
        const existing = (tables()[table] ?? []).find((current) =>
          keys.every((key) => current[key] === row[key]),
        );
        saved.push(
          ...(existing
            ? this.update(table, [existing], row)
            : this.insert(table, [row])),
        );
      }
      return saved;
    },
    /** `matches` are rows from read(); they're found again by id. */
    update(table: string, matches: Row[], changes: Row): Row[] {
      if (VIEWS[table]) throw new Error(`${table} is read-only`);
      const ids = new Set(matches.map((row) => row.id));
      const updated: Row[] = [];
      tables()[table] = (tables()[table] ?? []).map((row) => {
        if (!ids.has(row.id)) return row;
        const next = { ...row, ...copy(changes), updated_at: new Date().toISOString() };
        updated.push(next);
        return next;
      });
      return copy(updated);
    },
    remove(table: string, matches: Row[]): Row[] {
      if (VIEWS[table]) throw new Error(`${table} is read-only`);
      const ids = new Set(matches.map((row) => row.id));
      const removed = (tables()[table] ?? []).filter((row) => ids.has(row.id));
      tables()[table] = (tables()[table] ?? []).filter((row) => !ids.has(row.id));
      // An order's items go with it, like ON DELETE CASCADE.
      if (table === "orders") {
        tables().order_items = (tables().order_items ?? []).filter(
          (row) => !ids.has(row.order_id),
        );
      }
      return copy(removed);
    },
    /** Back to the original sample data. */
    reset() {
      store.__buferDemoTables = demoSeed();
    },
  };
}
