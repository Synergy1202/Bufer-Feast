// Statuses an admin can set on a paid order, with their names on screen.
// They match the statuses kitchens set (src/app/vendor/orders/actions.ts).

export const CORRECTABLE_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;

export const STATUS_NAMES: Record<string, string> = {
  pending: "Awaiting vendor",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready: "Ready for dispatch",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function statusName(status: string | null | undefined) {
  return status ? (STATUS_NAMES[status] ?? status.replace(/_/g, " ")) : "Unknown";
}
