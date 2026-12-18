import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type OrderRefund = {
  id: string;
  order_id: string;
  amount: number;
  paystack_reference: string | null;
  reason: string;
  refunded_on: string;
  recorded_by: string;
  created_at: string;
};

/**
 * Refunds recorded against the given orders, oldest first. Pages keep working
 * (with no refunds) on a database where 202612190003_order_refunds.sql hasn't
 * been run yet. Pass null to load every refund.
 */
export async function loadRefunds(
  client: SupabaseClient,
  orderIds: string[] | null,
): Promise<Map<string, OrderRefund[]>> {
  const refunds = new Map<string, OrderRefund[]>();
  if (orderIds?.length === 0) return refunds;
  let query = client
    .from("order_refunds")
    .select("id, order_id, amount, paystack_reference, reason, refunded_on, recorded_by, created_at")
    .order("created_at", { ascending: true });
  if (orderIds) query = query.in("order_id", orderIds);
  const { data, error } = await query;
  if (error) {
    console.warn("Refunds could not be read:", error.message);
    return refunds;
  }
  for (const row of (data ?? []) as OrderRefund[]) {
    refunds.set(row.order_id, [...(refunds.get(row.order_id) ?? []), { ...row, amount: Number(row.amount) }]);
  }
  return refunds;
}

export function refundedTotal(refunds: OrderRefund[] | undefined) {
  return (refunds ?? []).reduce((sum, refund) => sum + refund.amount, 0);
}

/** "Fri 18 Dec" for a refund's date (a plain date, no time zone shift). */
export function refundDay(value: string) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00+01:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}
