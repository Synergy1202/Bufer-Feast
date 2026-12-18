import "server-only";
import { adminClient } from "@/lib/server/admin";
import { loadRefunds } from "@/lib/server/refunds";
import { type AdminOrder, loadAdminOrders, rangeStart } from "../admin-data";

export const FINANCE_PERIODS = {
  "7d": { label: "Last 7 days", days: 7 },
  "30d": { label: "Last 30 days", days: 30 },
  all: { label: "All time", days: null },
} as const;
export type FinancePeriod = keyof typeof FINANCE_PERIODS;

export function financePeriod(value: string | undefined): FinancePeriod {
  return value && value in FINANCE_PERIODS ? (value as FinancePeriod) : "30d";
}

/** When the money arrived: Paystack's paid time, or the order time if missing. */
export function paidAt(order: AdminOrder) {
  return order.payment_paid_at || order.created_at;
}

/**
 * Paid orders in the period (by payment time), and checkouts in the period
 * that were started but never paid (by order time). Refunds are matched to
 * their order, so they count in the period of the original payment.
 */
export async function loadPayments(period: FinancePeriod) {
  const { orders, people } = await loadAdminOrders();
  const start = rangeStart(FINANCE_PERIODS[period].days);
  const within = (value: string) => !start || new Date(value) >= start;

  const paid = orders
    .filter((order) => order.payment_status === "paid" && within(paidAt(order)))
    .sort((a, b) => paidAt(b).localeCompare(paidAt(a)));
  const unpaid = orders.filter(
    (order) => order.payment_status !== "paid" && within(order.created_at),
  );
  const refunds = await loadRefunds(adminClient(), paid.map((order) => order.id));
  return { paid, unpaid, people, refunds };
}
