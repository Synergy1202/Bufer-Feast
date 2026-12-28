import "server-only";
import { adminClient } from "@/lib/server/admin";
import { isDemoMode } from "@/lib/demo/mode";

export const REFERRAL_REWARD = 2000;

export async function validReferralCode(code: string) {
  if (!/^[A-Z0-9]{16}$/.test(code) || isDemoMode()) return false;
  const admin = adminClient();
  const { data, error } = await admin.from("customer_referral_codes").select("customer_id").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;
  const { data: profile, error: profileError } = await admin.from("profiles").select("role,status").eq("id", data.customer_id).maybeSingle();
  if (profileError) throw new Error(profileError.message);
  return profile?.role === "customer" && profile.status === "active";
}

export async function referralDashboard(customerId: string) {
  const db = adminClient();
  const { error: insertError } = await db.from("customer_referral_codes")
    .upsert({ customer_id: customerId }, { onConflict: "customer_id", ignoreDuplicates: true });
  if (insertError) throw new Error(insertError.message);
  const [code, confirmed, pending, history] = await Promise.all([
    db.from("customer_referral_codes").select("code").eq("customer_id", customerId).single(),
    db.from("customer_referral_rewards").select("referred_user_id", { count: "exact", head: true }).eq("referrer_id", customerId).not("earned_at", "is", null),
    db.from("customer_referral_rewards").select("referred_user_id", { count: "exact", head: true }).eq("referrer_id", customerId).is("earned_at", null),
    db.from("customer_referral_rewards").select("created_at,earned_at,amount_naira").eq("referrer_id", customerId).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!code.data || code.error || confirmed.error || pending.error || history.error) throw new Error("Could not load referral dashboard.");
  return { code: String(code.data.code), confirmed: confirmed.count ?? 0, pending: pending.count ?? 0, history: (history.data ?? []) as { created_at: string; earned_at: string | null; amount_naira: number }[] };
}

export async function couponAmount(customerId: string, code: string, subtotal: number) {
  if (isDemoMode()) throw new Error("Coupons are unavailable in demo mode.");
  if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code) || !Number.isFinite(subtotal) || subtotal <= 0) throw new Error("Enter a valid coupon code.");
  const { data, error } = await adminClient().rpc("marketing_coupon_amount", { p_code: code, p_customer: customerId, p_food: subtotal });
  if (error) throw new Error(error.message);
  return Number(data);
}

export async function remainingWelcomeSlots() {
  if (isDemoMode()) return 0;
  try {
    const db = adminClient();
    const [campaign, slots] = await Promise.all([
      db.from("marketing_coupons").select("active,starts_at,ends_at").eq("code","WELCOME").maybeSingle(),
      db.from("welcome_coupon_enrollments").select("slot",{count:"exact",head:true}),
    ]);
    const now = Date.now();
    if (campaign.error || slots.error || !campaign.data?.active || !campaign.data.starts_at ||
        Date.parse(campaign.data.starts_at)>now ||
        (campaign.data.ends_at && Date.parse(campaign.data.ends_at)<=now)) return 0;
    return Math.max(0,20-(slots.count ?? 0));
  } catch {
    return 0;
  }
}

export async function availableWelcomeCoupon(customerId: string): Promise<boolean> {
  try {
    // The same database rule that checkout uses verifies enrollment and first-order eligibility.
    return (await couponAmount(customerId,"WELCOME",5001)) === 5000;
  } catch {
    return false;
  }
}
