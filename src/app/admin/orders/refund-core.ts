import "server-only";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";

// Shared by the order page's "Record a refund" and resolving an order
// problem with a refund. Not a server action: callers check requireAdmin().

export type RefundInput = {
  orderId: string;
  rawAmount: string;
  reference: string;
  reason: string;
  refundedOn: string;
};

export function readRefund(formData: FormData): RefundInput {
  return {
    orderId: String(formData.get("orderId") || ""),
    rawAmount: String(formData.get("amount") || "").replace(/[₦,\s]/g, ""),
    reference: String(formData.get("reference") || "").trim(),
    reason: String(formData.get("reason") || "").trim(),
    refundedOn: String(formData.get("refundedOn") || ""),
  };
}

const lagosToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

/**
 * Checks and saves a refund an admin has already sent from the Paystack
 * dashboard, and logs it. Nothing is sent from here. Refunds can't add up to
 * more than the customer paid. Throws on database errors; turn them into a
 * message with refundErrorMessage().
 */
export async function saveRefund(
  adminId: string,
  input: RefundInput,
): Promise<{ ok: false; message: string } | { ok: true; amount: number }> {
  const amount = Math.round(Number(input.rawAmount) * 100) / 100;
  if (!input.rawAmount || !Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "Enter the amount refunded, in naira." };
  }
  if (input.reference.length > 100) {
    return { ok: false, message: "Keep the Paystack reference under 100 characters." };
  }
  if (input.reason.length < 5 || input.reason.length > 1000) {
    return { ok: false, message: "Give a reason of at least 5 characters." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.refundedOn) || input.refundedOn > lagosToday()) {
    return { ok: false, message: "Enter the date the refund was sent, today or earlier." };
  }

  const admin = adminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select("id, user_id, total_price, delivery_fee, coupon_discount, payment_status, payment_paid_at, created_at")
    .eq("id", input.orderId)
    .maybeSingle();
  if (error) throw error;
  if (!order) return { ok: false, message: "This order no longer exists." };
  if (order.payment_status !== "paid") {
    return { ok: false, message: "Only paid orders can be refunded." };
  }
  const paidOn = String(order.payment_paid_at || order.created_at || "").slice(0, 10);
  if (paidOn && input.refundedOn < paidOn) {
    return { ok: false, message: "The refund date can't be before the payment." };
  }

  const { data: existing, error: existingError } = await admin
    .from("order_refunds")
    .select("amount")
    .eq("order_id", input.orderId);
  if (existingError) throw existingError;
  const collected = Number(order.total_price ?? 0) + Number(order.delivery_fee ?? 0) - Number(order.coupon_discount ?? 0);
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
    order_id: input.orderId,
    amount,
    paystack_reference: input.reference || null,
    reason: input.reason,
    refunded_on: input.refundedOn,
    recorded_by: adminId,
  });
  if (insertError) throw insertError;

  await recordAdminAudit({
    adminUserId: adminId,
    action: "refund_recorded",
    targetUserId: order.user_id as string | null,
    notes: input.reason,
    metadata: {
      order_id: input.orderId,
      amount,
      paystack_reference: input.reference || null,
      refunded_on: input.refundedOn,
    },
  });
  return { ok: true, amount };
}

/** A message for an admin when saving a refund threw. */
export function refundErrorMessage(error: unknown) {
  const text = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "");
  if (text.includes("audit log")) return text;
  if (text.includes("order_refunds")) {
    return "Refunds can't be recorded until the refunds database update (202612190003_order_refunds.sql) has been run.";
  }
  return "The refund couldn't be recorded. Please try again.";
}
