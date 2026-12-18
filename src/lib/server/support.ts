import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** A message sent from the public /support form. */
export type SupportRequest = {
  id: string;
  email: string | null;
  subject: string | null;
  message: string | null;
  status: string | null;
  created_at: string;
};

const COLUMNS = "id, email, subject, message, status, created_at";

/** The form inserts "open"; anything else counts as dealt with. */
export const isOpenSupport = (request: Pick<SupportRequest, "status">) =>
  (request.status ?? "open") === "open";

export const emailKey = (email: string | null | undefined) => (email ?? "").trim().toLowerCase();

/** Every support message, newest first. */
export async function loadSupportRequests(client: SupabaseClient) {
  const { data, error } = await client
    .from("support_requests")
    .select(COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load support messages: ${error.message}`);
  return (data ?? []) as SupportRequest[];
}

export async function loadSupportRequest(client: SupabaseClient, id: string) {
  const { data, error } = await client.from("support_requests").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) {
    // A malformed id is "not found", not a crash.
    if (error.code === "22P02") return null;
    throw new Error(`Could not load the support message: ${error.message}`);
  }
  return (data as SupportRequest | null) ?? null;
}

/** For the sidebar badge and Overview. Never throws. */
export async function countOpenSupport(client: SupabaseClient) {
  try {
    const { count, error } = await client
      .from("support_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "open");
    return error ? 0 : (count ?? 0);
  } catch {
    return 0;
  }
}

export type SupportChange = "note" | "closed" | "reopened";

export type SupportEvent = {
  admin_user_id: string | null;
  notes: string | null;
  change: SupportChange;
  created_at: string;
};

/**
 * What admins did with support messages, oldest first, read from the audit
 * log (the support table itself only keeps open or closed). Pass an id for
 * one message, or nothing for all of them.
 */
export async function loadSupportEvents(client: SupabaseClient, requestId?: string) {
  const { data, error } = await client
    .from("admin_audit_logs")
    .select("admin_user_id, notes, metadata, created_at")
    .eq("action", "support_ticket_updated")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load support history: ${error.message}`);

  const events = new Map<string, SupportEvent[]>();
  for (const row of (data ?? []) as {
    admin_user_id: string | null;
    notes: string | null;
    metadata: { support_request_id?: string; change?: SupportChange } | null;
    created_at: string;
  }[]) {
    const id = row.metadata?.support_request_id;
    const change = row.metadata?.change;
    if (!id || !change || (requestId && id !== requestId)) continue;
    const list = events.get(id) ?? [];
    list.push({ admin_user_id: row.admin_user_id, notes: row.notes, change, created_at: row.created_at });
    events.set(id, list);
  }
  return events;
}

/** The account a message's email belongs to, if any. */
export type Sender = {
  id: string;
  name: string;
  role: string | null;
  phone: string | null;
  status: string | null;
};

export async function loadSenders(client: SupabaseClient, emails: (string | null)[]) {
  const wanted = [...new Set(emails.map(emailKey).filter(Boolean))];
  const senders = new Map<string, Sender>();
  if (wanted.length === 0) return senders;
  const { data, error } = await client
    .from("profiles")
    .select("id, full_name, business_name, email, phone, role, status")
    .in("email", wanted);
  if (error) throw new Error(`Could not load accounts: ${error.message}`);
  for (const row of (data ?? []) as Record<string, string | null>[]) {
    senders.set(emailKey(row.email), {
      id: String(row.id),
      name: row.business_name?.trim() || row.full_name?.trim() || row.email || "Unnamed account",
      role: row.role,
      phone: row.phone,
      status: row.status,
    });
  }
  return senders;
}

export function senderKind(sender: Sender | undefined) {
  if (!sender) return "No account";
  if (sender.role === "vendor") return "Kitchen";
  if (sender.role === "admin") return "Admin";
  return "Customer";
}
