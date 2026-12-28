"use client";
import { useEffect, useState } from "react";
import { Gift, Copy, Share2, Wallet, Users } from "lucide-react";
import { Card } from "@/components/ds/card";
import { Button } from "@/components/ds/button";
import { naira } from "@/lib/menu-rules";

type Props = { code: string; confirmed: number; pending: number; history: {created_at:string;earned_at:string|null;amount_naira:number}[] };
export function ReferralView({code,confirmed,pending,history}:Props) {
  const [url,setUrl] = useState("");
  const [notice,setNotice] = useState("");
  useEffect(() => setUrl(new URL("/register?ref=" + encodeURIComponent(code), window.location.origin).href), [code]);
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNotice("Referral link copied."); }
    catch { setNotice("Select and copy the referral link above."); }
  }
  async function share() {
    if (navigator.share) {
      try { await navigator.share({title:"Join me on Bufer Feast",text:"Order from Lagos kitchens with Bufer Feast!",url}); }
      catch { /* Share cancelled */ }
    } else await copy();
  }
  return <>
    <div className="rounded-card bg-ink p-5 text-white sm:p-7">
      <Gift size={30} className="mb-3 text-brand-orange" aria-hidden />
      <h2 className="type-display-l mb-2">Good food is better together.</h2>
      <p className="type-body-m text-white/80">Earn ₦2,000 each time a friend joins using your link and verifies their customer account.</p>
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Card className="col-span-2 flex items-center justify-between gap-4">
        <div><p className="type-body-s text-fg-secondary">Total earned</p><p className="type-display-l text-fg">{naira.format(confirmed * 2000)}</p></div>
        <Wallet size={30} className="text-fg-action" aria-hidden />
      </Card>
      <Card><p className="type-body-s text-fg-secondary">Verified referrals</p><p className="type-heading-l">{confirmed}</p></Card>
      <Card><p className="type-body-s text-fg-secondary">Awaiting verification</p><p className="type-heading-l">{pending}</p></Card>
    </div>
    <Card className="flex flex-col gap-3">
      <h2 className="type-heading-s">Your personal invitation</h2>
      <p className="type-body-s text-fg-secondary">Your code: <strong className="text-fg">{code}</strong></p>
      <input aria-label="Your referral link" readOnly value={url} onFocus={e=>e.currentTarget.select()} className="w-full rounded-control border border-line-strong bg-quiet px-3 py-3 text-sm text-fg" />
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" disabled={!url} onClick={copy}><Copy size={16} aria-hidden /> Copy link</Button>
        <Button type="button" variant="secondary" disabled={!url} onClick={share}><Share2 size={16} aria-hidden /> Share</Button>
      </div>
      <p role="status" className="type-body-s text-fg-secondary">{notice}</p>
      <ol className="type-body-s list-decimal space-y-1 pl-5 text-fg-secondary"><li>Share your link with a friend.</li><li>They create and verify a new customer account.</li><li>₦2,000 is added to your earnings.</li></ol>
    </Card>
    <Card className="flex flex-col gap-3">
      <h2 className="type-heading-s">Withdraw earnings</h2>
      <div className="flex justify-between gap-2"><span className="type-body-s text-fg-secondary">Earned balance</span><strong>{naira.format(confirmed * 2000)}</strong></div>
      <div className="flex justify-between gap-2"><span className="type-body-s text-fg-secondary">Withdrawn</span><strong>₦0</strong></div>
      <p className="type-body-s text-fg-secondary">Bank withdrawals are coming soon. Your earnings are recorded, but payouts are not available until our payment service is activated.</p>
      <Button disabled type="button" className="w-full">Withdraw (coming soon)</Button>
    </Card>
    <Card className="flex flex-col gap-3">
      <h2 className="type-heading-s">Referral activity</h2>
      {!history.length ? <div className="py-5 text-center text-fg-secondary"><Users size={30} className="mx-auto mb-2" aria-hidden /><p>No referrals yet. Share your link to get started.</p></div>
       : <ul className="divide-y divide-line">{history.map((row,i)=><li key={row.created_at + i} className="flex items-center justify-between gap-3 py-3"><div><p className="type-body-m-strong">New customer</p><p className="type-body-s text-fg-secondary">{new Date(row.created_at).toLocaleDateString("en-NG",{timeZone:"Africa/Lagos",dateStyle:"medium"})}</p></div><div className="text-right"><p className="type-body-m-strong">{row.earned_at ? "+" + naira.format(row.amount_naira) : naira.format(row.amount_naira)}</p><p className="type-body-s text-fg-secondary">{row.earned_at ? "Earned" : "Pending"}</p></div></li>)}</ul>}
      {confirmed+pending>history.length && <p className="type-body-s text-fg-secondary">Showing the latest {history.length} referrals.</p>}
    </Card>
  </>;
}
