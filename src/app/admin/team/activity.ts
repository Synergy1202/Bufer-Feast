import "server-only";
import { money } from "@/lib/format";
import { orderReference } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import type { AdminAuditAction } from "@/lib/server/audit";
import { loadPeople, type PersonName } from "../admin-data";

/** Kinds of action, as the filter groups them. */
export const ACTIVITY_TYPES = {
  vendors: {
    label: "Vendor decisions",
    actions: ["vendor_approved", "vendor_rejected", "vendor_suspended", "vendor_changes_requested"],
  },
  private: {
    label: "Documents and bank details viewed",
    actions: ["vendor_document_viewed"],
  },
  orders: {
    label: "Orders and refunds",
    actions: ["order_status_corrected", "order_reviewed", "refund_recorded", "order_problem_resolved"],
  },
  payouts: { label: "Kitchen payouts", actions: ["payout_recorded"] },
  catalogue: { label: "Dishes hidden or restored", actions: ["dish_hidden", "dish_restored"] },
  support: { label: "Support messages", actions: ["support_ticket_updated"] },
  customers: { label: "Customer accounts", actions: ["customer_account_reviewed"] },
  exports: { label: "CSV exports", actions: ["report_exported"] },
} satisfies Record<string, { label: string; actions: AdminAuditAction[] }>;
export type ActivityType = keyof typeof ACTIVITY_TYPES;

export const ACTIVITY_PERIODS = {
  "7d": { label: "Last 7 days", days: 7 },
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
  all: { label: "All time", days: null },
} as const;
export type ActivityPeriod = keyof typeof ACTIVITY_PERIODS;

export type ActivityFilters = {
  period: ActivityPeriod;
  admin: string;
  type: ActivityType | "";
  q: string;
};

export function readFilters(params: Record<string, string | undefined>): ActivityFilters {
  return {
    period: params.period && params.period in ACTIVITY_PERIODS ? (params.period as ActivityPeriod) : "30d",
    admin: /^[0-9a-f-]{36}$/i.test(params.admin ?? "") ? (params.admin as string) : "",
    type: params.type && params.type in ACTIVITY_TYPES ? (params.type as ActivityType) : "",
    q: (params.q ?? "").trim().slice(0, 100),
  };
}

/** The query string for a set of filters, without the defaults. */
export function filterQuery(filters: ActivityFilters) {
  const query = new URLSearchParams();
  if (filters.period !== "30d") query.set("period", filters.period);
  if (filters.admin) query.set("admin", filters.admin);
  if (filters.type) query.set("type", filters.type);
  if (filters.q) query.set("q", filters.q);
  return query.toString();
}

type AuditRow = {
  id: string;
  admin_user_id: string | null;
  action: string;
  target_user_id: string | null;
  notes: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type ActivityEntry = {
  id: string;
  at: string;
  adminId: string | null;
  adminName: string;
  action: string;
  typeLabel: string;
  /** What happened, in a sentence. */
  text: string;
  /** Where to see it, when there's a page for it. */
  href: string | null;
  /** The reason or note the admin wrote, if any. */
  detail: string | null;
};

const typeOf = (action: string) =>
  (Object.values(ACTIVITY_TYPES) as { label: string; actions: string[] }[]).find((type) =>
    type.actions.includes(action),
  )?.label ?? "Other";

const statusName = (status: unknown) => String(status ?? "unknown").replace(/_/g, " ");
const naira = (value: unknown) => money(Number(value ?? 0));
const text = (value: unknown) => (typeof value === "string" && value ? value : null);

function describe(row: AuditRow, people: Map<string, PersonName>) {
  const meta = row.metadata ?? {};
  const target = people.get(row.target_user_id ?? "");
  const who = target?.name ?? "an account that no longer exists";
  const vendorHref = row.target_user_id ? `/admin/vendors/${row.target_user_id}` : null;
  const orderId = text(meta.order_id);
  const order = orderId ? orderReference(orderId) : "an order";
  const orderHref = orderId ? `/admin/orders/${orderId}` : null;

  switch (row.action) {
    case "vendor_approved":
      return { text: `Approved ${who}`, href: vendorHref, detail: null };
    case "vendor_rejected":
      return { text: `Turned down ${who}'s application`, href: vendorHref, detail: row.notes };
    case "vendor_suspended":
      return { text: `Suspended ${who}`, href: vendorHref, detail: row.notes };
    case "vendor_changes_requested":
      return { text: `Asked ${who} for changes to their application`, href: vendorHref, detail: row.notes };
    case "vendor_document_viewed": {
      const thing =
        meta.type === "bank_account" ? "full bank account number" : meta.type === "cac" ? "CAC certificate" : "ID document";
      return {
        text: `Viewed ${who}'s ${thing}`,
        href: meta.type === "bank_account" && row.target_user_id ? `/admin/payouts/${row.target_user_id}` : vendorHref,
        detail: null,
      };
    }
    case "customer_account_reviewed":
      return {
        text: `Reviewed ${who}'s account`,
        href: target?.email ? `/admin/customers?q=${encodeURIComponent(target.email)}` : null,
        detail: row.notes,
      };
    case "order_reviewed":
      return { text: `Reviewed order ${order}`, href: orderHref, detail: row.notes };
    case "order_status_corrected":
      return {
        text: `Changed order ${order} from ${statusName(meta.from)} to ${statusName(meta.to)}`,
        href: orderHref,
        detail: row.notes,
      };
    case "refund_recorded":
      return { text: `Recorded a ${naira(meta.amount)} refund on order ${order}`, href: orderHref, detail: row.notes };
    case "order_problem_resolved":
      return {
        text:
          meta.outcome === "refunded"
            ? `Resolved a problem on order ${order} with a ${naira(meta.refunded)} refund`
            : `Resolved a problem on order ${order} without a refund`,
        href: text(meta.problem_id) ? `/admin/problems/${meta.problem_id}` : orderHref,
        detail: row.notes,
      };
    case "payout_recorded":
      return {
        text: `Recorded a ${naira(meta.amount)} payout to ${who}`,
        href: row.target_user_id ? `/admin/payouts/${row.target_user_id}` : null,
        detail: [text(meta.bank_reference) && `Reference ${meta.bank_reference}`, row.notes].filter(Boolean).join(" · ") || null,
      };
    case "dish_hidden":
    case "dish_restored":
      return {
        text: `${row.action === "dish_hidden" ? "Hid" : "Published again"} ${text(meta.title) ?? "a dish"} from ${who}`,
        href: text(meta.menu_id) ? `/admin/catalogue/${meta.menu_id}` : null,
        detail: row.notes,
      };
    case "support_ticket_updated": {
      const from = target ? ` from ${target.name}` : "";
      const verb = meta.change === "closed" ? "Closed" : meta.change === "reopened" ? "Opened again" : "Added a note to";
      return {
        text: `${verb} a support message${from}`,
        href: text(meta.support_request_id) ? `/admin/support/${meta.support_request_id}` : null,
        detail: row.notes,
      };
    }
    case "report_exported":
      return {
        text: `Downloaded ${row.notes ?? "a CSV"}`,
        href: null,
        detail: typeof meta.rows === "number" ? `${meta.rows} ${meta.rows === 1 ? "row" : "rows"}` : null,
      };
    default:
      return { text: row.action.replace(/_/g, " "), href: null, detail: row.notes };
  }
}

/**
 * Admin actions matching the filters, newest first, up to `limit`. `more`
 * says whether older matching actions were left out.
 */
export async function loadActivity(filters: ActivityFilters, limit: number) {
  let query = adminClient()
    .from("admin_audit_logs")
    .select("id, admin_user_id, action, target_user_id, notes, metadata, created_at")
    .order("created_at", { ascending: false });
  const days = ACTIVITY_PERIODS[filters.period].days;
  if (days !== null) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
    const start = new Date(new Date(`${today}T00:00:00+01:00`).getTime() - (days - 1) * 86_400_000);
    query = query.gte("created_at", start.toISOString());
  }
  if (filters.admin) query = query.eq("admin_user_id", filters.admin);
  if (filters.type) query = query.in("action", ACTIVITY_TYPES[filters.type].actions);
  // A search is matched on the described text, so read more rows for it.
  const { data, error } = await query.limit(filters.q ? 5000 : limit + 1);
  if (error) throw new Error(`Could not load the activity log: ${error.message}`);
  const rows = (data ?? []) as AuditRow[];

  const people = await loadPeople(rows.flatMap((row) => [row.admin_user_id, row.target_user_id]));
  let entries: ActivityEntry[] = rows.map((row) => ({
    id: row.id,
    at: row.created_at,
    adminId: row.admin_user_id,
    adminName: people.get(row.admin_user_id ?? "")?.name ?? "Unknown admin",
    action: row.action,
    typeLabel: typeOf(row.action),
    ...describe(row, people),
  }));
  if (filters.q) {
    const needle = filters.q.toLowerCase();
    entries = entries.filter((entry) =>
      [entry.text, entry.detail, entry.adminName].some((value) => value?.toLowerCase().includes(needle)),
    );
  }
  return { entries: entries.slice(0, limit), more: entries.length > limit };
}

export type AdminMember = {
  id: string;
  name: string;
  email: string | null;
  status: string | null;
  joined: string | null;
  lastAction: string | null;
  actions30d: number;
};

/** Everyone with an admin profile, with when they last did something. */
export async function loadAdmins() {
  const client = adminClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [profiles, recent, latest] = await Promise.all([
    client.from("profiles").select("id, full_name, email, status, created_at").eq("role", "admin"),
    client.from("admin_audit_logs").select("admin_user_id").gte("created_at", since),
    client.from("admin_audit_logs").select("admin_user_id, created_at").order("created_at", { ascending: false }).limit(2000),
  ]);
  if (profiles.error) throw new Error(`Could not load admins: ${profiles.error.message}`);
  if (recent.error) throw new Error(recent.error.message);
  if (latest.error) throw new Error(latest.error.message);

  const counts = new Map<string, number>();
  for (const row of (recent.data ?? []) as { admin_user_id: string | null }[]) {
    if (row.admin_user_id) counts.set(row.admin_user_id, (counts.get(row.admin_user_id) ?? 0) + 1);
  }
  const last = new Map<string, string>();
  for (const row of (latest.data ?? []) as { admin_user_id: string | null; created_at: string }[]) {
    if (row.admin_user_id && !last.has(row.admin_user_id)) last.set(row.admin_user_id, row.created_at);
  }
  return ((profiles.data ?? []) as Record<string, string | null>[])
    .map(
      (row): AdminMember => ({
        id: String(row.id),
        name: row.full_name?.trim() || row.email || "Unnamed admin",
        email: row.email,
        status: row.status,
        joined: row.created_at,
        lastAction: last.get(String(row.id)) ?? null,
        actions30d: counts.get(String(row.id)) ?? 0,
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}
