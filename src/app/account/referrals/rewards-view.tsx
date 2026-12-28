"use client";

import { useState } from "react";
import { Copy, Gift, TicketPercent, Users } from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { naira } from "@/lib/menu-rules";
import type { CustomerCoupon, referralDashboard } from "@/lib/server/marketing";
import { ReferralView } from "./referral-view";

type ReferralData = Awaited<ReturnType<typeof referralDashboard>>;
const statusLabels: Record<CustomerCoupon["status"], string> = {
  available: "Available",
  not_eligible: "Not eligible",
  used: "Used",
  reserved: "Reserved",
  unavailable: "Unavailable",
};

function CouponCard({ coupon }: { coupon: CustomerCoupon }) {
  const [notice, setNotice] = useState("");
  const available = coupon.status === "available";

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setNotice("Coupon copied. Enter it at checkout.");
    } catch {
      setNotice("Select and copy the coupon code.");
    }
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className={available ? "bg-ink text-white p-5 sm:p-6" : "bg-quiet text-fg p-5 sm:p-6"}>
        <div className="flex items-start justify-between gap-3">
          <TicketPercent size={30} className="text-brand-orange" strokeWidth={1.8} aria-hidden />
          <span className={available ? "rounded-full bg-white/15 px-3 py-1 type-label-s text-white" : "rounded-full bg-surface border border-line px-3 py-1 type-label-s text-fg-secondary"}>{statusLabels[coupon.status]}</span>
        </div>
        <p className={available ? "mt-4 type-body-s text-white/80" : "mt-4 type-body-s text-fg-secondary"}>{coupon.code === "WELCOME" ? "Welcome offer" : "Special offer"}</p>
        <h3 className="type-display-l mt-1">{naira.format(coupon.amount)} OFF</h3>
        <p className={available ? "mt-1 type-body-s text-white/80" : "mt-1 type-body-s text-fg-secondary"}>{coupon.firstOrderOnly ? "First order discount" : "Food order discount"}</p>
      </div>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-dashed border-line-strong bg-surface px-3 py-2">
          <div className="min-w-0"><p className="type-caption text-fg-secondary">Coupon code</p><p className="type-heading-s break-all select-all">{coupon.code}</p></div>
          {available && <Button type="button" size="m" variant="secondary" onClick={copyCode}><Copy size={16} aria-hidden /> Copy code</Button>}
        </div>
        <p className="type-body-s text-fg-secondary">{coupon.message}</p>
        <p className="type-body-s text-fg-secondary">Minimum food subtotal {naira.format(coupon.minimum)}. Delivery excluded. {coupon.endsAt ? `Valid until ${new Date(coupon.endsAt).toLocaleString("en-NG",{timeZone:"Africa/Lagos",dateStyle:"medium",timeStyle:"short"})} WAT.` : ""}</p>
        {coupon.code === "WELCOME" && <p className="type-body-s text-fg-secondary">Limited to the first 20 new customer registrations.</p>}
        {available && <Link href="/kitchens" className={buttonClasses({ className: "w-full" })}>Browse kitchens</Link>}
        {coupon.orderId && <Link href={`/orders/${coupon.orderId}`} className={buttonClasses({ variant: "secondary", className:"w-full" })}>View order</Link>}
        {notice && <p role="status" className="type-body-s text-fg-secondary">{notice}</p>}
      </div>
    </Card>
  );
}

export function RewardsView({ referrals, coupons }: { referrals: ReferralData | null; coupons: CustomerCoupon[] | null }) {
  const [tab, setTab] = useState<"coupons" | "referrals">("coupons");

  return <>
    <div className="grid grid-cols-2 gap-1 p-1 rounded-card border border-line bg-quiet" aria-label="Rewards sections">
      <button type="button" aria-pressed={tab==="coupons"} onClick={()=>setTab("coupons")} className={`focus-ring flex items-center justify-center gap-2 rounded-control px-2 py-3 type-body-m-strong ${tab==="coupons"?"bg-surface text-fg shadow-sm":"text-fg-secondary"}`}>
        <TicketPercent size={20} aria-hidden /> Coupons
      </button>
      <button type="button" aria-pressed={tab==="referrals"} onClick={()=>setTab("referrals")} className={`focus-ring flex items-center justify-center gap-2 rounded-control px-2 py-3 type-body-m-strong ${tab==="referrals"?"bg-surface text-fg shadow-sm":"text-fg-secondary"}`}>
        <Users size={20} aria-hidden /> Refer &amp; earn
      </button>
    </div>
    {tab==="coupons" ? <>
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-m">Your coupons</h2>
        <p className="type-body-s text-fg-secondary">Copy an available coupon and enter it at checkout to save on food.</p>
      </div>
      {coupons === null ? <Alert tone="warning" title="Coupons could not load">Please refresh the page and try again.</Alert> :
       coupons.length === 0 ? <Card className="py-7 text-center"><Gift size={30} className="mx-auto mb-2 text-fg-secondary" aria-hidden /><h3 className="type-heading-s">No offers right now</h3><p className="type-body-s mt-1 text-fg-secondary">New seasonal deals will appear here when they become available.</p></Card> :
       coupons.map(coupon => <CouponCard key={coupon.code} coupon={coupon} />)}
    </> : referrals ? <ReferralView {...referrals}/> : <Alert tone="warning" title="Referrals could not load">Please refresh the page and try again.</Alert>}
  </>;
}
