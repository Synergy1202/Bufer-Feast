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

export type CustomerCoupon = {
  code: string;
  amount: number;
  minimum: number;
  firstOrderOnly: boolean;
  endsAt: string | null;
  status: "available" | "not_eligible" | "used" | "reserved" | "unavailable";
  message: string;
  orderId?: string;
};

/** Only explicitly public campaigns and this customer's own redemption history. */
export async function customerCoupons(customerId: string): Promise<CustomerCoupon[]> {
  if (isDemoMode()) return [];
  const db = adminClient();
  const [campaigns, orders, welcome] = await Promise.all([
    db.from("marketing_coupons")
      .select("code,amount_naira,minimum_food_naira,first_order_only,starts_at,ends_at,active")
      .eq("show_on_rewards", true).order("created_at", { ascending: true }),
    db.from("orders").select("id,coupon_code,payment_status")
      .eq("user_id", customerId).not("coupon_code", "is", null).order("created_at", { ascending: false }),
    db.from("welcome_coupon_enrollments").select("slot").eq("customer_id", customerId).maybeSingle(),
  ]);
  if (campaigns.error || orders.error || welcome.error) throw new Error("Could not load your coupons.");
  const now = Date.now();
  const live = (c: {active:boolean;starts_at:string|null;ends_at:string|null}) =>
    c.active && (!c.starts_at || Date.parse(c.starts_at) <= now) &&
    (!c.ends_at || Date.parse(c.ends_at) > now);
  const visible = (campaigns.data ?? []).filter(c => c.amount_naira && (c.code === "WELCOME" || live(c)));
  return Promise.all(visible.map(async (campaign): Promise<CustomerCoupon> => {
    const amount = Number(campaign.amount_naira);
    const minimum = Math.max(Number(campaign.minimum_food_naira), amount + 1);
    const firstOrderOnly = campaign.first_order_only || campaign.code === "WELCOME";
    const details = { code: campaign.code, amount, minimum, firstOrderOnly, endsAt: campaign.ends_at };
    const order = (orders.data ?? []).find(o => o.coupon_code === campaign.code);
    if (order) {
      const paid = order.payment_status === "paid";
      return { ...details, status: paid ? "used" : "reserved", message: paid ? "You used this coupon on a completed payment." : "This coupon is reserved for an existing order.", orderId: order.id };
    }
    if (campaign.code === "WELCOME" && !welcome.data) {
      return { ...details, status: "not_eligible", message: "Reserved for the first 20 new customer registrations. Your account does not have a reserved spot." };
    }
    if (!live(campaign)) return { ...details, status: "unavailable", message: "This promotion is not currently active." };
    // The checkout RPC is the authoritative eligibility rule. No discount is
    // reserved by checking it here; the actual order validates it again.
    const { data: discount, error } = await db.rpc("marketing_coupon_amount", {
      p_code: campaign.code, p_customer: customerId, p_food: minimum,
    });
    if (!error && Number(discount) === amount) {
      return { ...details, status: "available", message: firstOrderOnly ? "Use on your first paid order." : "Use once on an eligible order." };
    }
    const message = error?.message ?? "";
    if (message.includes("first paid order") || message.includes("verified customers") || message.includes("first 20")) {
      return { ...details, status: "not_eligible", message: firstOrderOnly ? "This offer is only available before your first paid order." : "This offer is not available for your account." };
    }
    return { ...details, status: "unavailable", message: "This coupon cannot be applied right now. Try checking again at checkout." };
  }));
}
