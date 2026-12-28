import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomerPage } from "@/components/customer-page";
import { Card } from "@/components/ds/card";
import { Alert } from "@/components/ds/alert";
import { authClient, verifiedCustomer } from "@/lib/server/auth";
import { isDemoMode } from "@/lib/demo/mode";
import { referralDashboard } from "@/lib/server/marketing";
import { ReferralView } from "./referral-view";
export const dynamic = "force-dynamic";
export default async function ReferralsPage() {
  const user = await verifiedCustomer();
  if (!user) redirect("/login?redirect=/account/referrals");
  const db = await authClient();
  const { data: profile } = await db.from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "customer") redirect("/account");
  if (profile.status !== "active" || isDemoMode()) return (
    <CustomerPage title="Refer and earn" back={{href:"/account",label:"My account"}}>
      <Card><Alert tone="warning" title="Referral rewards unavailable">
        {isDemoMode() ? "Sign in to your real customer account to access referrals." : "Verify your customer account to unlock your referral link."}
      </Alert><Link href="/account" className="type-body-m-strong text-fg-action">Back to my account</Link></Card>
    </CustomerPage>
  );
  let dashboard: Awaited<ReturnType<typeof referralDashboard>>;
  try { dashboard = await referralDashboard(user.id); }
  catch (error) {
    console.error("Referral dashboard failed:", error);
    return <CustomerPage title="Refer and earn" back={{href:"/account",label:"My account"}}><Alert tone="warning" title="Rewards could not load">Please refresh or try again later.</Alert></CustomerPage>;
  }
  return <CustomerPage title="Refer and earn" back={{href:"/account",label:"My account"}}><ReferralView {...dashboard} /></CustomerPage>;
}
