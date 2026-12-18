import "server-only";
import { adminClient } from "@/lib/server/admin";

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
  total_price: number | null;
  delivery_fee: number | null;
  headcount: number | null;
  scheduled_time: string | null;
  delivery_window: string | null;
  delivery_address: string | null;
  created_at: string;
  order_items: AdminOrderItem[] | null;
};

const ORDER_COLUMNS = `
  id, user_id, vendor_id, status, payment_status, total_price, delivery_fee,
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
export function orderTotal(order: Pick<AdminOrder, "total_price" | "delivery_fee">) {
  return Number(order.total_price ?? 0) + Number(order.delivery_fee ?? 0);
}

export function isPaid(order: Pick<AdminOrder, "payment_status">) {
  return order.payment_status === "paid";
}
