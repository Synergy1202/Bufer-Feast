"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";
import { loadProblem } from "@/lib/server/order-problems";
import { readRefund, refundErrorMessage, saveRefund } from "../orders/refund-core";

export type ResolveState = { ok: boolean; message: string } | null;

/**
 * Closes a customer's problem report with a note they will see. With the
 * "refunded" outcome it first records the refund (already sent in Paystack),
 * using the same checks as the order page.
 */
export async function resolveProblem(
  _previous: ResolveState,
  formData: FormData,
): Promise<ResolveState> {
  const problemId = String(formData.get("problemId") || "");
  const outcome = String(formData.get("outcome") || "");
  const note = String(formData.get("note") || "").trim();
  let refunded = 0;

  try {
    const adminUser = await requireAdmin();
    if (outcome !== "refunded" && outcome !== "no_refund") {
      return { ok: false, message: "Choose whether the customer was refunded." };
    }
    if (note.length < 5 || note.length > 1000) {
      return { ok: false, message: "Write a note for the customer of at least 5 characters." };
    }

    const admin = adminClient();
    const problem = await loadProblem(admin, problemId);
    if (!problem) return { ok: false, message: "This report couldn't be found." };
    if (problem.status !== "open") {
      return { ok: false, message: "This report has already been resolved. Refresh the page." };
    }

    if (outcome === "refunded") {
      const result = await saveRefund(adminUser.id, {
        ...readRefund(formData),
        orderId: problem.order_id,
        reason: note,
      });
      if (!result.ok) return result;
      refunded = result.amount;
    }

    const { data: updated, error } = await admin
      .from("order_problems")
      .update({
        status: "resolved",
        outcome,
        resolution_note: note,
        resolved_by: adminUser.id,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", problem.id)
      .eq("status", "open")
      .select("id");
    if (error) throw error;
    if (!updated?.length) {
      return { ok: false, message: "This report was resolved by someone else. Refresh the page." };
    }

    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "order_problem_resolved",
      targetUserId: problem.customer_id,
      notes: note,
      metadata: { order_id: problem.order_id, problem_id: problem.id, outcome, refunded },
    });
  } catch (error) {
    console.error("Resolving an order problem failed:", error);
    return { ok: false, message: refundErrorMessage(error).replace("The refund couldn't be recorded", "The report couldn't be resolved") };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/orders", "layout");
  return {
    ok: true,
    message:
      outcome === "refunded"
        ? `Resolved with a refund of ₦${refunded.toLocaleString("en-NG")}. The customer sees your note on their order.`
        : "Resolved. The customer sees your note on their order.",
  };
}
