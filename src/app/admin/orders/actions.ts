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

export type RefundState = { ok: boolean; message: string } | null;

const lagosToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/**
 * Records a refund an admin has already sent from the Paystack dashboard.
 * Nothing is sent from here: the row only lets Financials and the customer's
 * order page show the refund. Refunds can't add up to more than was paid.
 */
export async function recordRefund(
  _previous: RefundState,
  formData: FormData,
): Promise<RefundState> {
  let amount = 0;
  try {
    const adminUser = await requireAdmin();
    const orderId = String(formData.get("orderId") || "");
    const rawAmount = String(formData.get("amount") || "").replace(/[₦,\s]/g, "");
    const reference = String(formData.get("reference") || "").trim();
    const reason = String(formData.get("reason") || "").trim();
    const refundedOn = String(formData.get("refundedOn") || "");

    amount = Math.round(Number(rawAmount) * 100) / 100;
    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: "Enter the amount refunded, in naira." };
    }
    if (reference.length > 100) {
      return { ok: false, message: "Keep the Paystack reference under 100 characters." };
    }
    if (reason.length < 5 || reason.length > 1000) {
      return { ok: false, message: "Give a reason of at least 5 characters." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(refundedOn) || refundedOn > lagosToday()) {
      return { ok: false, message: "Enter the date the refund was sent, today or earlier." };
    }

    const admin = adminClient();
    const { data: order, error } = await admin
      .from("orders")
      .select("id, user_id, total_price, delivery_fee, payment_status, payment_paid_at, created_at")
      .eq("id", orderId)
      .maybeSingle();
    if (error) throw error;
    if (!order) return { ok: false, message: "This order no longer exists." };
    if (order.payment_status !== "paid") {
      return { ok: false, message: "Only paid orders can be refunded." };
    }
    const paidOn = String(order.payment_paid_at || order.created_at || "").slice(0, 10);
    if (paidOn && refundedOn < paidOn) {
      return { ok: false, message: "The refund date can't be before the payment." };
    }

    const { data: existing, error: existingError } = await admin
      .from("order_refunds")
      .select("amount")
      .eq("order_id", orderId);
    if (existingError) throw existingError;
    const collected = Number(order.total_price ?? 0) + Number(order.delivery_fee ?? 0);
    const refunded = (existing ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
    const left = Math.round((collected - refunded) * 100) / 100;
    if (amount > left) {
      return {
        ok: false,
        message:
          left > 0
            ? `That's more than is left to refund (₦${left.toLocaleString("en-NG")}).`
            : "This order has already been refunded in full.",
      };
    }

    const { error: insertError } = await admin.from("order_refunds").insert({
      order_id: orderId,
      amount,
      paystack_reference: reference || null,
      reason,
      refunded_on: refundedOn,
      recorded_by: adminUser.id,
    });
    if (insertError) throw insertError;

    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "refund_recorded",
      targetUserId: order.user_id as string | null,
      notes: reason,
      metadata: { order_id: orderId, amount, paystack_reference: reference || null, refunded_on: refundedOn },
    });
  } catch (error) {
    console.error("Recording a refund failed:", error);
    const text = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
    return {
      ok: false,
      message: text.includes("audit log")
        ? text
        : text.includes("order_refunds")
          ? "Refunds can't be recorded until the refunds database update (202612190003_order_refunds.sql) has been run."
          : "The refund couldn't be recorded. Please try again.",
    };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/orders", "layout");
  return { ok: true, message: `Refund of ₦${amount.toLocaleString("en-NG")} recorded.` };
}
