"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";
import { savePayout } from "@/lib/server/payouts";

export type PayoutState = { ok: boolean; message: string } | null;

/** Records a bank transfer already sent to a kitchen. No money moves here. */
export async function recordPayout(_previous: PayoutState, formData: FormData): Promise<PayoutState> {
  try {
    const adminUser = await requireAdmin();
    const result = await savePayout(adminUser.id, {
      vendorId: String(formData.get("vendorId") || ""),
      rawAmount: String(formData.get("amount") || "").replace(/[₦,\s]/g, ""),
      paidOn: String(formData.get("paidOn") || ""),
      reference: String(formData.get("reference") || "").trim(),
      note: String(formData.get("note") || "").trim(),
    });
    if (!result.ok) return result;
    revalidatePath("/admin", "layout");
    revalidatePath("/vendor/settlements");
    return {
      ok: true,
      message: `Payout of ₦${result.amount.toLocaleString("en-NG")} recorded. The kitchen sees it on their Earnings page.`,
    };
  } catch (error) {
    console.error("Recording a payout failed:", error);
    const text = error instanceof Error ? error.message : "";
    if (text.includes("audit log")) return { ok: false, message: text };
    if (text.includes("kitchen_payouts")) {
      return {
        ok: false,
        message: "Payouts can't be recorded until the database update 202612190006_kitchen_payouts.sql has been run.",
      };
    }
    return { ok: false, message: "The payout couldn't be recorded. Please try again." };
  }
}

export type BankState = { ok: true; accountNumber: string } | { ok: false; message: string } | null;

/**
 * The kitchen's full account number, for sending a transfer. Each look is
 * logged first, like opening a vendor's documents.
 */
export async function revealAccountNumber(_previous: BankState, formData: FormData): Promise<BankState> {
  const vendorId = String(formData.get("vendorId") || "");
  try {
    const adminUser = await requireAdmin();
    const { data, error } = await adminClient()
      .from("fernami_vendor_applications")
      .select("account_number")
      .eq("user_id", vendorId)
      .maybeSingle();
    if (error) throw error;
    const accountNumber = (data?.account_number as string | null)?.trim();
    if (!accountNumber) return { ok: false, message: "This kitchen hasn't given an account number." };
    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "vendor_document_viewed",
      targetUserId: vendorId,
      targetApplicationUserId: vendorId,
      notes: "Bank account number, for a payout",
      metadata: { type: "bank_account" },
    });
    return { ok: true, accountNumber };
  } catch (error) {
    console.error("Showing an account number failed:", error);
    return { ok: false, message: "The account number couldn't be shown. Please try again." };
  }
}
