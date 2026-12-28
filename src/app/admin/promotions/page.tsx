import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { isDemoMode } from "@/lib/demo/mode";
import { CouponForm, type Coupon } from "./coupon-form";
import { naira } from "@/lib/menu-rules";

export const dynamic = "force-dynamic";
export default async function PromotionsPage() {
  await requireAdmin();
  if (isDemoMode()) return <main className="p-6"><h1 className="type-heading-l">Promotions</h1><p>Available on the real customer database.</p></main>;
  const db = adminClient();
  const [codes,earned,pending,coupons,welcomeSlots,welcomeOrders] = await Promise.all([
    db.from("customer_referral_codes").select("customer_id",{count:"exact",head:true}),
    db.from("customer_referral_rewards").select("referred_user_id",{count:"exact",head:true}).not("earned_at","is",null),
    db.from("customer_referral_rewards").select("referred_user_id",{count:"exact",head:true}).is("earned_at",null),
    db.from("marketing_coupons").select("code,amount_naira,minimum_food_naira,first_order_only,starts_at,ends_at,active,show_on_rewards").order("created_at",{ascending:true}),
    db.from("welcome_coupon_enrollments").select("slot",{count:"exact",head:true}),
    db.from("orders").select("id",{count:"exact",head:true}).eq("coupon_code","WELCOME").eq("payment_status","paid"),
  ]);
  if (codes.error || earned.error || pending.error || coupons.error || welcomeSlots.error || welcomeOrders.error) return <main className="p-6"><h1 className="type-heading-l">Promotions</h1><p>Could not load promotions. Retry later.</p></main>;
  return <main className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-8">
    <h1 className="type-heading-l">Promotions</h1>
    <section className="flex flex-col gap-3"><h2 className="type-heading-m">Referral programme</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
        ["Referral links", String(codes.count ?? 0)],["Verified referrals",String(earned.count ?? 0)],["Pending verification",String(pending.count ?? 0)],["Recorded rewards",naira.format((earned.count ?? 0)*2000)]
      ].map(([label,value])=><div key={label} className="rounded-card border border-line bg-surface p-4"><p className="type-body-s text-fg-secondary">{label}</p><p className="type-heading-l">{value}</p></div>)}</div>
      <p className="type-body-s text-fg-secondary">₦2,000 per verified new customer. Referral withdrawals are disabled until payouts are integrated.</p>
    </section>
    <section className="flex flex-col gap-3"><h2 className="type-heading-m">Coupon campaigns</h2><p className="type-body-s text-fg-secondary">Coupons discount food, not delivery. Each code is reserved once per customer. WELCOME is limited to the first 20 new customer registrations. Discounts are funded by Bufer Feast, not deducted from kitchen earnings.</p>
      <div className="rounded-card border border-line bg-surface p-4 flex flex-col gap-2"><h3 className="type-heading-s">WELCOME launch campaign</h3><p className="type-heading-l">{welcomeSlots.count ?? 0} / 20 registrations</p><p className="type-body-s text-fg-secondary">{Math.max(0,20-(welcomeSlots.count ?? 0))} spots left · {welcomeOrders.count ?? 0} paid orders with WELCOME · Maximum discount budget {naira.format(100000)}</p><progress className="w-full accent-[var(--color-brand-orange)]" max={20} value={welcomeSlots.count ?? 0} aria-label="Welcome coupon registration slots" /></div>
      {(coupons.data as Coupon[] ?? []).map(coupon=><CouponForm key={coupon.code} coupon={coupon}/>)}
      <CouponForm />
    </section>
  </main>;
}
