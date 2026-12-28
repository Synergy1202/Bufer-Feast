"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { isDemoMode } from "@/lib/demo/mode";

export type CouponState = {ok:boolean;message:string}|null;
export async function saveCoupon(_prev:CouponState, form:FormData):Promise<CouponState> {
  await requireAdmin();
  if (isDemoMode()) return {ok:false,message:"Promotions are unavailable in demo mode."};
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const rawAmount = String(form.get("amount") ?? "").trim();
  const amount = rawAmount ? Number(rawAmount) : null;
  const minimum = Number(form.get("minimum") || 0);
  const firstOrder = form.get("first_order") === "on";
  const active = form.get("active") === "on";
  const showOnRewards = form.get("show_on_rewards") === "on";
  const editing = form.get("editing") === "yes";
  function date(name:string) {
    const value = String(form.get(name) || "");
    if (!value) return null;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Enter a valid Lagos date and time.");
    return new Date(value + ":00+01:00").toISOString();
  }
  try {
    if (!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)) throw new Error("Use 3 to 32 letters, digits, underscores or hyphens for the code.");
    if (amount !== null && (!Number.isInteger(amount) || amount <= 0 || amount > 2147483647)) throw new Error("Enter a positive whole-naira discount.");
    if (!Number.isInteger(minimum) || minimum < 0 || minimum > 2147483647) throw new Error("Enter a non-negative whole-naira minimum order.");
    if (active && amount === null) throw new Error("Set a discount amount before activating a coupon.");
    const starts = date("starts");
    const ends = date("ends");
    if (starts && ends && ends <= starts) throw new Error("The end must be after the start.");
    const db = adminClient();
    if (code === "WELCOME") {
      if (!editing) throw new Error("WELCOME already exists as the fixed launch coupon.");
      const { data: campaign, error: lookupError } = await db.from("marketing_coupons").select("starts_at").eq("code","WELCOME").single();
      if (lookupError || !campaign) throw new Error("WELCOME campaign could not be loaded.");
      if (ends && campaign.starts_at && Date.parse(ends) <= Date.parse(campaign.starts_at)) throw new Error("The end must be after the campaign launch.");
      const { error } = await db.from("marketing_coupons").update({active,ends_at:ends,show_on_rewards:true}).eq("code","WELCOME");
      if (error) throw new Error(error.message);
      revalidatePath("/admin/promotions");
      revalidatePath("/register");
      revalidatePath("/account/referrals");
      return {ok:true,message:"WELCOME campaign saved."};
    }
    const row = {code, amount_naira:amount, minimum_food_naira:minimum, first_order_only:firstOrder, starts_at:starts, ends_at:ends, active, show_on_rewards:showOnRewards};
    const result = editing ? await db.from("marketing_coupons").update(row).eq("code", code).select("code").single() : await db.from("marketing_coupons").insert(row).select("code").single();
    if (result.error) throw new Error(result.error.code === "23505" ? "That coupon code already exists." : result.error.message);
    revalidatePath("/admin/promotions");
    revalidatePath("/account/referrals");
    return {ok:true,message:"Coupon saved."};
  } catch(error) { return {ok:false,message:error instanceof Error ? error.message : "Coupon could not be saved."}; }
}
