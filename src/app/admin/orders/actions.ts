"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";
import { CORRECTABLE_STATUSES } from "./statuses";

export type CorrectionState = { ok: boolean; message: string } | null;

/**
 * Sets a paid order's status by hand, for when the kitchen or delivery
 * partner couldn't (for example a missed "Mark delivered"). Like the vendor's
 * own status buttons, it changes only the status: nobody is messaged, nothing
 * is refunded and the delivery partner isn't told.
 */
export async function correctOrderStatus(
  _previous: CorrectionState,
  formData: FormData,
): Promise<CorrectionState> {
  try {
    const adminUser = await requireAdmin();
    const orderId = String(formData.get("orderId") || "");
    const next = String(formData.get("status") || "");
    const seen = String(formData.get("current") || "");
    const reason = String(formData.get("reason") || "").trim();

    if (!(CORRECTABLE_STATUSES as readonly string[]).includes(next)) {
      return { ok: false, message: "Choose a status." };
    }
    if (reason.length < 5 || reason.length > 1000) {
      return { ok: false, message: "Give a reason of at least 5 characters." };
    }

    const admin = adminClient();
    const { data: order, error } = await admin
      .from("orders")
      .select("id, status, payment_status, vendor_id, user_id")
      .eq("id", orderId)
      .maybeSingle();
    if (error) throw error;
    if (!order) return { ok: false, message: "This order no longer exists." };
    if (order.payment_status !== "paid") {
      return { ok: false, message: "Only paid orders can be corrected." };
    }
    if (order.status !== seen) {
      return {
        ok: false,
        message: "This order's status changed while you were looking. Refresh the page and check it again.",
      };
    }
    if (order.status === next) {
      return { ok: false, message: "The order already has that status." };
    }

    // Only update if nobody else changed it in the meantime.
    const { data: updated, error: updateError } = await admin
      .from("orders")
      .update({ status: next })
      .eq("id", orderId)
      .eq("status", order.status)
      .select("id");
    if (updateError) throw updateError;
    if (!updated?.length) {
      return {
        ok: false,
        message: "This order's status changed while you were looking. Refresh the page and check it again.",
      };
    }

    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "order_status_corrected",
      targetUserId: order.vendor_id as string | null,
      notes: reason,
      metadata: { order_id: orderId, from: order.status, to: next },
    });
  } catch (error) {
    console.error("Order status correction failed:", error);
    return {
      ok: false,
      message:
        error instanceof Error && error.message.includes("audit log")
          ? error.message
          : "The status couldn't be changed. Please try again.",
    };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/orders", "layout");
  revalidatePath("/vendor", "layout");
  return { ok: true, message: "Status corrected and logged." };
}
