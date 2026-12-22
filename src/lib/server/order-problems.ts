import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Labels match the customer's report form (src/app/orders/[id]/report).
export const PROBLEM_KINDS = {
  missing_items: "Missing items",
  wrong_items: "Wrong items",
  quality: "Temperature or quality",
  late: "Late",
  other: "Other",
} as const;
export type ProblemKind = keyof typeof PROBLEM_KINDS;

export function problemKindName(kind: string | null | undefined) {
  return kind && kind in PROBLEM_KINDS ? PROBLEM_KINDS[kind as ProblemKind] : "Problem";
}

export type OrderProblem = {
  id: string;
  order_id: string;
  customer_id: string;
  kind: string;
  affected_dishes: string[] | null;
  details: string;
  status: "open" | "resolved";
  outcome: "refunded" | "no_refund" | null;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

const COLUMNS =
  "id, order_id, customer_id, kind, affected_dishes, details, status, outcome, resolution_note, resolved_by, resolved_at, created_at";

/**
 * Reported problems, newest first: all of them, or those on the given
 * orders. `available` is false where 202612190004_order_problems.sql hasn't
 * been run, so pages can say reports aren't switched on yet.
 */
export async function loadProblems(
  client: SupabaseClient,
  orderIds?: string[],
): Promise<{ problems: OrderProblem[]; available: boolean }> {
  if (orderIds?.length === 0) return { problems: [], available: true };
  let query = client.from("order_problems").select(COLUMNS).order("created_at", { ascending: false });
  if (orderIds) query = query.in("order_id", orderIds);
  const { data, error } = await query;
  if (error) {
    console.warn("Order problems could not be read:", error.message);
    return { problems: [], available: false };
  }
  return { problems: (data ?? []) as OrderProblem[], available: true };
}

export async function loadProblem(client: SupabaseClient, id: string) {
  const { data, error } = await client.from("order_problems").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) {
    console.warn("Order problem could not be read:", error.message);
    return null;
  }
  return data as OrderProblem | null;
}

/** Open reports, for the admin sidebar badge. 0 when unavailable. */
export async function countOpenProblems(client: SupabaseClient) {
  const { count, error } = await client
    .from("order_problems")
    .select("id", { count: "exact", head: true })
    .eq("status", "open");
  return error ? 0 : (count ?? 0);
}
