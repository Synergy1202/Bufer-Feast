import "server-only";
import { adminClient } from "@/lib/server/admin";
import { authClient, requireVendor } from "@/lib/server/auth";

export type VendorOrderItem = {
  id: string;
  dish_name: string | null;
  headcount: number | null;
  total_price: number | null;
};

export type VendorOrder = {
  id: string;
  delivery_address: string | null;
  delivery_provider: string | null;
  delivery_window: string | null;
  event_type: string | null;
  scheduled_time: string | null;
  allergies: string | null;
  special_instructions: string | null;
  headcount: number | null;
  total_price: number | null;
  status: string;
  payment_paid_at: string | null;
  delivery_distance_km: number | null;
  shipbubble_tracking_url: string | null;
  created_at: string;
  order_items: VendorOrderItem[] | null;
};

const COLUMNS = `
  id, delivery_address, delivery_provider, delivery_window, event_type, scheduled_time,
  allergies, special_instructions, headcount, total_price, status,
  payment_paid_at, delivery_distance_km, shipbubble_tracking_url, created_at,
  order_items (id, dish_name, headcount, total_price)
`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ACTIVE_STATUSES = [
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
] as const;

/** Paid orders for the signed-in kitchen. Unpaid orders are never shown. */
export async function loadVendorOrders() {
  const vendor = await requireVendor();
  const client = await authClient();
  const { data, error } = await client
    .from("orders")
    .select(COLUMNS)
    .eq("vendor_id", vendor.id)
    .eq("payment_status", "paid")
    .order("scheduled_time", { ascending: true, nullsFirst: false });
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  return {
    vendor,
    orders: (data ?? []) as unknown as VendorOrder[],
  };
}

export async function loadVendorOrder(id: string) {
  const vendor = await requireVendor();
  if (!UUID.test(id)) return { vendor, order: null };
  const client = await authClient();
  const { data, error } = await client
    .from("orders")
    .select(COLUMNS)
    .eq("id", id)
    .eq("vendor_id", vendor.id)
    .eq("payment_status", "paid")
    .maybeSingle();
  if (error) throw new Error(`Could not load the order: ${error.message}`);
  return { vendor, order: (data ?? null) as unknown as VendorOrder | null };
}

/** Average kitchen rating from customers' reviews of delivered orders. */
export async function loadVendorRating(vendorId: string) {
  const { data, error } = await adminClient()
    .from("vendor_reviews")
    .select("kitchen_rating")
    .eq("vendor_id", vendorId)
    .eq("is_visible", true);
  if (error || !data?.length) return null;
  const total = data.reduce((sum, row) => sum + Number(row.kitchen_rating), 0);
  return { average: total / data.length, count: data.length };
}

/** YYYY-MM-DD of a timestamp in Lagos. */
export function lagosDay(value: string | Date | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    date,
  );
}

/** The seven Lagos dates of the week (Monday first) containing today. */
export function currentWeek() {
  const today = lagosDay(new Date()) as string;
  const [year, month, day] = today.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const monday = new Date(utc);
  monday.setUTCDate(utc.getUTCDate() - ((utc.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
}

export function dayLabel(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function itemsSummary(order: VendorOrder) {
  return (order.order_items ?? [])
    .map(
      (item) =>
        `${item.headcount ?? ""}${item.headcount ? " × " : ""}${item.dish_name ?? "Dish"}`,
    )
    .join(", ");
}
