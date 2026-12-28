"use client";
import { useActionState } from "react";
import { saveCoupon, type CouponState } from "./actions";

export type Coupon = { code:string; amount_naira:number|null; minimum_food_naira:number; first_order_only:boolean; starts_at:string|null; ends_at:string|null; active:boolean; show_on_rewards:boolean };
const input = "w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-fg";
function lagosInput(date:string|null|undefined) { return date ? new Date(new Date(date).getTime()+3600000).toISOString().slice(0,16) : ""; }
export function CouponForm({coupon}:{coupon?:Coupon}) {
  const welcome = coupon?.code === "WELCOME";
  const [state,action,pending]=useActionState<CouponState,FormData>(saveCoupon,null);
  return <form action={action} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="type-heading-s">{coupon ? coupon.code : "Create a coupon"}</h2>{coupon && <span className="type-body-s text-fg-secondary">{coupon.active ? "Enabled" : "Draft / disabled"}</span>}</div>
    <input type="hidden" name="editing" value={coupon ? "yes":"no"} />
    {welcome && <p className="type-body-s text-fg-secondary">Fixed launch offer: ₦5,000 per eligible registration, first 20 customers only. You can pause the offer or set its end date.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="type-body-s-strong">Coupon code<input className={input} name="code" defaultValue={coupon?.code ?? ""} readOnly={!!coupon} required maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,31}" placeholder="NEWYEAR" /></label>
      <label className="type-body-s-strong">Discount (₦)<input className={input} name="amount" readOnly={welcome} type="number" min="1" step="1" defaultValue={coupon?.amount_naira ?? ""} placeholder="Not set" /></label>
      <label className="type-body-s-strong">Minimum food subtotal (₦)<input className={input} name="minimum" readOnly={welcome} type="number" min="0" step="1" defaultValue={coupon?.minimum_food_naira ?? 0} required /></label>
      <label className="type-body-s-strong">Starts (Lagos time)<input className={input} name="starts" readOnly={welcome} type="datetime-local" defaultValue={lagosInput(coupon?.starts_at)} /></label>
      <label className="type-body-s-strong">Ends (Lagos time)<input className={input} name="ends" type="datetime-local" defaultValue={lagosInput(coupon?.ends_at)} /></label>
      <div className="flex flex-col gap-2 justify-end"><label className="flex gap-2 items-center"><input type="checkbox" name="first_order" disabled={welcome} defaultChecked={coupon?.first_order_only ?? false} /> First paid order only</label><label className="flex gap-2 items-center"><input type="checkbox" name="show_on_rewards" disabled={welcome} defaultChecked={welcome || (coupon?.show_on_rewards ?? true)} /> Show on customer rewards page</label><label className="flex gap-2 items-center"><input type="checkbox" name="active" defaultChecked={coupon?.active ?? false} /> Enable coupon</label></div>
    </div>
    <button type="submit" disabled={pending} className="rounded-control bg-action px-4 py-3 type-body-m-strong text-fg-inverse disabled:opacity-60 self-start">{pending?"Saving…":coupon?"Save changes":"Create coupon"}</button>
    {state && <p role="status" className={state.ok?"text-fg":"text-danger"}>{state.message}</p>}
  </form>;
}
