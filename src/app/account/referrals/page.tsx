import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomerPage } from "@/components/customer-page";
import { Card } from "@/components/ds/card";
import { Alert } from "@/components/ds/alert";
import { authClient, verifiedCustomer } from "@/lib/server/auth";
import { isDemoMode } from "@/lib/demo/mode";
import { customerCoupons, referralDashboard } from "@/lib/server/marketing";
import { RewardsView } from "./rewards-view";
export const dynamic = "force-dynamic";
export default async function ReferralsPage() {
  const user = await verifiedCustomer();
  if (!user) redirect("/login?redirect=/account/referrals");
  const db = await authClient();
  const { data: profile } = await db.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "customer") redirect("/account");
  if (profile.status !== "active" || isDemoMode()) return (
    <CustomerPage title="Rewards and bonuses" back={{href:"/account",label:"My account"}}>
      <Card><Alert tone="warning" title="Rewards unavailable">
        {isDemoMode() ? "Sign in to your real customer account to access referrals." : "Verify your customer account to access your coupons and referral link."}
      </Alert><Link href="/account" className="type-body-m-strong text-fg-action">Back to my account</Link></Card>
    </CustomerPage>
  );
  const [referrals, coupons] = await Promise.allSettled([referralDashboard(user.id), customerCoupons(user.id)]);
  if (referrals.status === "rejected") console.error("Referral dashboard failed:", referrals.reason);
  if (coupons.status === "rejected") console.error("Coupon dashboard failed:", coupons.reason);
  return <CustomerPage title="Rewards and bonuses" back={{href:"/account",label:"My account"}}>
    <RewardsView
      referrals={referrals.status === "fulfilled" ? referrals.value : null}
      coupons={coupons.status === "fulfilled" ? coupons.value : null}
    />
  </CustomerPage>;
}
