import AccountClient from "./AccountClient";
import { loadCustomerOrders } from "@/app/orders/load-orders";
import { authClient, requireCustomer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const customer = await requireCustomer();
  const supabase = await authClient();

  const [
    { data: userResult },
    { data: profile },
    { data: addresses, error: addressesError },
    ordersResult,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("full_name, phone, birthday, marketing_opt_in, created_at, primary_address")
      .eq("id", customer.id)
      .maybeSingle(),
    supabase
      .from("saved_addresses")
      .select("id, label, address, created_at")
      .eq("user_id", customer.id)
      .order("created_at", { ascending: false }),
    loadCustomerOrders().catch((error) => {
      console.error("Failed to load account orders:", error);
      return [];
    }),
  ]);

  if (addressesError) {
    console.error("Failed to load saved addresses:", addressesError.message);
  }

  const orders = ordersResult.map(({ order, kitchenName }) => ({
    id: order.id,
    kitchenName,
    status: order.status,
    paymentStatus: order.payment_status,
    headcount: order.headcount,
    totalPrice: Number(order.total_price || 0),
    deliveryFee: Number(order.delivery_fee || 0),
    scheduledTime: order.scheduled_time,
    deliveryWindow: order.delivery_window,
    createdAt: order.created_at,
  }));

  const user = userResult.user;
  return (
    <AccountClient
      user={{
        email: user?.email || customer.email,
        createdAt: user?.created_at || profile?.created_at || null,
        lastSignInAt: user?.last_sign_in_at || null,
      }}
      profile={profile}
      addresses={addresses || []}
      orders={orders}
      signedOut={!user}
    />
  );
}