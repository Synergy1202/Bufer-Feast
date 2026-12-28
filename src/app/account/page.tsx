import AccountClient from "./AccountClient";
import { authClient, requireCustomer } from "@/lib/server/auth";
import { availableWelcomeCoupon } from "@/lib/server/marketing";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const customer = await requireCustomer();
  const supabase = await authClient();

  const [
    { data: userResult },
    { data: profile },
    { data: addresses, error: addressesError },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("id", customer.id)
      .maybeSingle(),
    supabase
      .from("saved_addresses")
      .select("id, label, address")
      .eq("user_id", customer.id)
      .order("created_at", { ascending: false }),
  ]);

  if (addressesError) {
    console.error("Failed to load saved addresses:", addressesError.message);
  }

  const user = userResult.user;
  const welcomeCoupon = user ? await availableWelcomeCoupon(customer.id) : false;
  if (!user) {
    return (
      <AccountClient
        user={{ email: customer.email }}
        profile={profile}
        addresses={addresses || []}
        signedOut
      />
    );
  }

  return (
    <AccountClient
      welcomeCoupon={welcomeCoupon}
      user={{ email: user.email || customer.email }}
      profile={profile}
      addresses={addresses || []}
    />
  );
}