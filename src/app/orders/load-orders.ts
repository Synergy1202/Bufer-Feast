import "server-only";
import { adminClient } from "@/lib/server/admin";
import { authClient, requireCustomer } from "@/lib/server/auth";
import { loadProblems } from "@/lib/server/order-problems";
import { loadRefunds } from "@/lib/server/refunds";

export type OrderItem = {
  id: string;
  menu_id: string | null;
  headcount: number | null;
  total_price: number | null;
  dish_name: string | null;
};

export type CustomerOrder = {
  id: string;
  vendor_id: string;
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
  payment_status: string | null;
  payment_paid_at: string | null;
  delivery_fee: number | null;
  coupon_code?: string | null;
  coupon_discount?: number | null;
  shipbubble_tracking_url: string | null;
  created_at: string;
  order_items: OrderItem[] | null;
};

export type OrderReview = {
  kitchen_rating: number;
  food_rating: number;
  comment: string | null;
};

const ORDER_COLUMNS = `
  id, vendor_id, delivery_address, delivery_provider, delivery_window, event_type, scheduled_time,
  allergies, special_instructions, headcount, total_price, status,
  payment_status, payment_paid_at, delivery_fee, coupon_code, coupon_discount, shipbubble_tracking_url,
  created_at,
  order_items (id, menu_id, headcount, total_price, dish_name)
`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function kitchenNames(
  client: Awaited<ReturnType<typeof authClient>>,
  ids: string[],
) {
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const { data } = await client
    .from("public_vendor_profiles")
    .select("id, display_name")
    .in("id", ids);
  for (const vendor of data ?? []) {
    const name = (vendor.display_name as string | null)?.trim();
    if (name) names.set(vendor.id as string, name);
  }
  return names;
}

/** The signed-in customer's orders, newest first. */
export async function loadCustomerOrders() {
  const customer = await requireCustomer();
  const client = await authClient();
  const { data, error } = await client
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("user_id", customer.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const orders = (data ?? []) as unknown as CustomerOrder[];
  const names = await kitchenNames(client, [
    ...new Set(orders.map((order) => order.vendor_id)),
  ]);
  return orders.map((order) => ({
    order,
    kitchenName: names.get(order.vendor_id) ?? "Partner kitchen",
  }));
}

/** One of the signed-in customer's orders, or null if it isn't theirs. */
export async function loadCustomerOrder(id: string) {
  const customer = await requireCustomer();
  if (!UUID.test(id)) return null;
  const client = await authClient();
  const { data, error } = await client
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("id", id)
    .eq("user_id", customer.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const order = data as unknown as CustomerOrder;

  if (order.delivery_provider === "pickup" && order.payment_status === "paid" && !order.delivery_address) {
    const { data } = await adminClient().from("profiles").select("location").eq("id", order.vendor_id).maybeSingle();
    order.delivery_address = data?.location?.trim() || null;
  }

  // Refunds and problem reports are server-only; the order was checked to be
  // theirs above.
  const [names, review, refunds, problems] = await Promise.all([
    kitchenNames(client, [order.vendor_id]),
    client
      .from("vendor_reviews")
      .select("kitchen_rating, food_rating, comment")
      .eq("order_id", order.id)
      .eq("customer_id", customer.id)
      .maybeSingle(),
    loadRefunds(adminClient(), [order.id]),
    loadProblems(adminClient(), [order.id]),
  ]);

  return {
    order,
    kitchenName: names.get(order.vendor_id) ?? "Partner kitchen",
    review: (review.data ?? null) as OrderReview | null,
    refunds: refunds.get(order.id) ?? [],
    problems: problems.problems,
    /** False until the order problems database update has been run. */
    problemsAvailable: problems.available,
  };
}

/** Food total: the order's stored total, which checkout priced from the database. */
export function foodTotal(order: CustomerOrder) {
  const stored = Number(order.total_price);
  if (Number.isFinite(stored) && stored > 0) return stored;
  return (order.order_items ?? []).reduce(
    (sum, item) => sum + Number(item.total_price || 0),
    0,
  );
}
