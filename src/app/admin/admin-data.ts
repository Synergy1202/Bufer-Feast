import "server-only";
import { COMMISSION_RATE, commissionOn } from "@/lib/earnings";
import { adminClient } from "@/lib/server/admin";

export { COMMISSION_RATE };

export const VENDOR_TYPES: Record<string, string> = {
  home_food: "Home kitchen",
  restaurant: "Restaurant",
  local_dish: "Local dishes",
};

export function vendorTypeLabel(value: string | null | undefined) {
  return value ? (VENDOR_TYPES[value] ?? value.replace(/_/g, " ")) : "—";
}

export type AdminOrderItem = {
  menu_id: string | null;
  dish_name: string | null;
  headcount: number | null;
  total_price: number | null;
};

export type AdminOrder = {
  id: string;
  user_id: string | null;
  vendor_id: string | null;
  status: string;
  payment_status: string | null;
  payment_reference: string | null;
  payment_paid_at: string | null;
  payment_channel: string | null;
  total_price: number | null;
  delivery_fee: number | null;
  coupon_discount?: number | null;
  headcount: number | null;
  scheduled_time: string | null;
  delivery_window: string | null;
  delivery_address: string | null;
  created_at: string;
  order_items: AdminOrderItem[] | null;
};

const ORDER_COLUMNS = `
  id, user_id, vendor_id, status, payment_status, payment_reference,
  payment_paid_at, payment_channel, total_price, delivery_fee, coupon_discount,
  headcount, scheduled_time, delivery_window, delivery_address, created_at,
  order_items (menu_id, dish_name, headcount, total_price)
`;

export type PersonName = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string | null;
};

/** Every order, newest first, with the names of its customer and kitchen. */
export async function loadAdminOrders() {
  const client = adminClient();
  const { data, error } = await client
    .from("orders")
    .select(ORDER_COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  const orders = (data ?? []) as unknown as AdminOrder[];

  const people = await loadPeople([
    ...orders.map((order) => order.user_id),
    ...orders.map((order) => order.vendor_id),
  ]);
  return { orders, people };
}

/** Names of the given accounts: business name for kitchens. */
export async function loadPeople(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const people = new Map<string, PersonName>();
  if (unique.length === 0) return people;
  const { data, error } = await adminClient()
    .from("profiles")
    .select("id, full_name, business_name, email, phone, status")
    .in("id", unique);
  if (error) throw new Error(`Could not load accounts: ${error.message}`);
  for (const row of (data ?? []) as Record<string, string | null>[]) {
    people.set(String(row.id), {
      id: String(row.id),
      name:
        row.business_name?.trim() ||
        row.full_name?.trim() ||
        row.email ||
        "Unnamed account",
      email: row.email,
      phone: row.phone,
      status: row.status,
    });
  }
  return people;
}

/** What the customer was charged: items plus delivery. */
export function orderTotal(order: Pick<AdminOrder, "total_price" | "delivery_fee" | "coupon_discount">) {
  return Number(order.total_price ?? 0) + Number(order.delivery_fee ?? 0) - Number(order.coupon_discount ?? 0);
}

export function isPaid(order: Pick<AdminOrder, "payment_status">) {
  return order.payment_status === "paid";
}

/**
 * How a paid order's money divides. Paystack pays everything into Bufer
 * Feast's account; kitchens are paid by bank transfer, recorded on
 * /admin/payouts. A cancelled order has no commission or kitchen share.
 */
export function paymentSplit(order: Pick<AdminOrder, "total_price" | "delivery_fee" | "coupon_discount" | "status">) {
  const items = Number(order.total_price ?? 0);
  const delivery = Number(order.delivery_fee ?? 0);
  const cancelled = order.status === "cancelled" || order.status === "canceled";
  const commission = cancelled ? 0 : commissionOn(items);
  return {
    collected: items + delivery - Number(order.coupon_discount ?? 0),
    discount: Number(order.coupon_discount ?? 0),
    items,
    delivery,
    commission,
    kitchenShare: cancelled ? 0 : items - commission,
    cancelled,
  };
}

/** Start of a "last N days" range in Lagos (today counts), or null for all time. */
export function rangeStart(days: number | null) {
  if (days === null) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  const midnight = new Date(`${today}T00:00:00+01:00`);
  return new Date(midnight.getTime() - (days - 1) * 86_400_000);
}

/**
 * The area part of a delivery address: "12 Herbert Macaulay Way, Yaba, Lagos"
 * gives "Yaba". Postcodes, "Lagos" and "Nigeria" are skipped. Null when the
 * address has only one part.
 */
export function deliveryArea(address: string | null | undefined) {
  const parts = (address ?? "")
    .split(",")
    .map((part) => part.replace(/\d{5,6}/g, "").trim())
    .filter((part) => part && !/^(lagos|lagos state|nigeria)$/i.test(part));
  return parts.length > 1 ? parts[parts.length - 1] : null;
}
