import "server-only";
import { isCancelled } from "@/lib/order-status";
import { isPaid, loadAdminOrders, rangeStart } from "../admin-data";

export const REPORT_PERIODS = {
  "30d": { label: "Last 30 days", days: 30 },
  "90d": { label: "Last 90 days", days: 90 },
  all: { label: "All time", days: null },
} as const;
export type ReportPeriod = keyof typeof REPORT_PERIODS;

export function reportPeriod(value: string | undefined): ReportPeriod {
  return value && value in REPORT_PERIODS ? (value as ReportPeriod) : "30d";
}

/**
 * Paid orders placed in the period. `orders` leaves out cancelled ones;
 * `cancelled` holds those, for the kitchens' cancellation counts.
 */
export async function loadReport(period: ReportPeriod) {
  const { orders, people } = await loadAdminOrders();
  const start = rangeStart(REPORT_PERIODS[period].days);
  const inPeriod = orders.filter(
    (order) => isPaid(order) && (!start || new Date(order.created_at) >= start),
  );
  return {
    orders: inPeriod.filter((order) => !isCancelled(order.status)),
    cancelled: inPeriod.filter((order) => isCancelled(order.status)),
    people,
  };
}
