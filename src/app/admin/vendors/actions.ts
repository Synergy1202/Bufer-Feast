"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { changeItems } from "@/lib/vendor-changes";
import { sendVendorRejectionEmail } from "@/lib/server/resend";

function validateUserId(userId: string) {
  if (!userId || typeof userId !== "string") {
    throw new Error("A valid vendor user ID is required.");
  }
}

function policyNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}
function cleanReason(reason: string) {
  const value = reason.trim();

  if (!value) {
    throw new Error("A reason is required.");
  }

  if (value.length < 5) {
    throw new Error(
      "The reason must contain at least 5 characters.",
    );
  }

  if (value.length > 2000) {
    throw new Error(
      "The reason must not exceed 2,000 characters.",
    );
  }

  return value;
}

async function getApplication(userId: string) {
  validateUserId(userId);

  const admin = adminClient();

  const result = await admin
    .from("fernami_vendor_applications")
    .select(
      "user_id, email, business_name, status, reapplication_count",
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (result.error) {
    throw new Error(
      `Could not load vendor application: ${result.error.message}`,
    );
  }

  if (!result.data) {
    throw new Error("Vendor application not found.");
  }

  return result.data as unknown as {
    user_id: string;
    email: string | null;
    business_name: string | null;
    status: string | null;
    reapplication_count: number | null;
  };
}

function refreshAdminPages() {
  revalidatePath("/admin", "layout");
  revalidatePath("/vendor/pending");
}

export async function approveVendor(userId: string, note = ""): Promise<void> {
  const adminUser = await requireAdmin();
  if (adminUser.id === userId) throw new Error("You cannot approve your own vendor application.");
  await getApplication(userId);
  const admin = adminClient();
  const { error } = await admin.rpc("review_vendor_application", {
    p_user_id: userId,
    p_admin_id: adminUser.id,
    p_decision: "approve",
    p_reason: note.trim() || "Application approved after administrator review.",
    p_max_resubmissions: policyNumber(process.env.VENDOR_MAX_RESUBMISSIONS, 2),
    p_cooldown_days: policyNumber(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS, 7),
  });
  if (error) {
    console.error("[vendor-review] approval failed", { code: error.code, message: error.message, userId });
    if (/confirm the signup email/i.test(error.message)) throw new Error("The vendor must confirm their signup email before approval.");
    throw new Error("The vendor application could not be approved. Refresh and try again.");
  }
  await recordAdminAudit({ adminUserId: adminUser.id, action: "vendor_approved", targetUserId: userId, targetApplicationUserId: userId, notes: note.trim() || "Vendor application approved." });
  refreshAdminPages();
}

export async function rejectVendor(userId: string, reason: string): Promise<void> {
  const adminUser = await requireAdmin();
  const rejectionReason = cleanReason(reason);
  const application = await getApplication(userId);
  const admin = adminClient();
  const maxResubmissions = policyNumber(process.env.VENDOR_MAX_RESUBMISSIONS, 2);
  const cooldownDays = policyNumber(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS, 7);
  const { data, error } = await admin.rpc("review_vendor_application", {
    p_user_id: userId,
    p_admin_id: adminUser.id,
    p_decision: "reject",
    p_reason: rejectionReason,
    p_max_resubmissions: maxResubmissions,
    p_cooldown_days: cooldownDays,
  });
  if (error) {
    console.error("[vendor-review] rejection failed", { code: error.code, message: error.message, userId });
    if (/confirm the signup email/i.test(error.message)) throw new Error("The vendor must confirm their signup email before review.");
    throw new Error("The vendor application could not be rejected. Refresh and try again.");
  }
  const review = Array.isArray(data) ? data[0] : data;
  const reapplicationAllowed = review?.reapplication_allowed === true;
  const nextReapplicationAt = review?.next_reapplication_at || null;
  const used = review?.reapplication_count ?? application.reapplication_count ?? 0;
  const reviewedAt = review?.reviewed_at || new Date().toISOString();
  await recordAdminAudit({ adminUserId: adminUser.id, action: "vendor_rejected", targetUserId: userId, targetApplicationUserId: userId, notes: rejectionReason });
  try {
    if (!application.email) throw new Error("The vendor application has no email address.");
    await sendVendorRejectionEmail({
      to: application.email,
      businessName: application.business_name || "your business",
      reason: rejectionReason,
      reapplicationAllowed,
      nextReapplicationAt,
      remainingAttempts: Math.max(0, maxResubmissions - used),
      idempotencyKey: `vendor-rejection-${userId}-${new Date(reviewedAt).getTime()}`,
    });
    await admin.from("fernami_vendor_applications").update({ rejection_email_status: "sent", rejection_email_sent_at: new Date().toISOString(), rejection_email_error: null }).eq("user_id", userId).eq("status", "rejected");
  } catch (emailError) {
    const message = emailError instanceof Error ? emailError.message : "Unknown email error";
    console.error("[vendor-rejection-email] delivery failed", { userId, message });
    await admin.from("fernami_vendor_applications").update({ rejection_email_status: "failed", rejection_email_error: message.slice(0, 500) }).eq("user_id", userId).eq("status", "rejected");
  }
  refreshAdminPages();
}

export async function suspendVendor(
  userId: string,
  reason: string,
): Promise<void> {
  const adminUser = await requireAdmin();
  const suspensionReason = cleanReason(reason);
  const application = await getApplication(userId);
  const admin = adminClient();
  const now = new Date().toISOString();

  if (
    application.status !== "approved"
  ) {
    throw new Error(
      "Only approved vendors can be suspended.",
    );
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      status: "suspended",
      is_open: false,
      suspension_reason: suspensionReason,
    })
    .eq("id", userId)
    .eq("role", "vendor");

  if (profileError) {
    throw new Error(
      `Could not suspend vendor: ${profileError.message}`,
    );
  }

  const { error: applicationError } = await admin
    .from("fernami_vendor_applications")
    .update({
      reviewed_at: now,
      reviewed_by: adminUser.id,
      suspension_reason: suspensionReason,
      admin_notes: suspensionReason,
    })
    .eq("user_id", userId);

  if (applicationError) {
    throw new Error(
      `Could not save suspension reason: ${applicationError.message}`,
    );
  }

  await recordAdminAudit({
    adminUserId: adminUser.id,
    action: "vendor_suspended",
    targetUserId: userId,
    targetApplicationUserId: userId,
    notes: suspensionReason,
  });

  refreshAdminPages();
}

export async function reinstateVendor(
  userId: string,
  reason: string,
): Promise<void> {
  const adminUser = await requireAdmin();
  const note = cleanReason(reason);
  const application = await getApplication(userId);
  const admin = adminClient();

  const { data: profile, error: profileLookupError } = await admin
    .from("profiles")
    .select("status")
    .eq("id", userId)
    .eq("role", "vendor")
    .maybeSingle();

  if (profileLookupError) {
    throw new Error(`Could not load vendor profile: ${profileLookupError.message}`);
  }
  if (profile?.status !== "suspended") {
    throw new Error("Only suspended vendors can be reinstated.");
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      status: "active",
      is_open: false,
      suspension_reason: null,
    })
    .eq("id", userId)
    .eq("role", "vendor");

  if (profileError) {
    throw new Error(`Could not reinstate vendor: ${profileError.message}`);
  }

  const { error: applicationError } = await admin
    .from("fernami_vendor_applications")
    .update({
      suspension_reason: null,
      admin_notes: note,
      reviewed_at: new Date().toISOString(),
      reviewed_by: adminUser.id,
    })
    .eq("user_id", userId);

  if (applicationError) {
    throw new Error(`Could not save suspension undo: ${applicationError.message}`);
  }

  try {
    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "vendor_reinstated",
      targetUserId: userId,
      targetApplicationUserId: userId,
      notes: note,
    });
  } catch (auditError) {
    if (application.status !== "approved") throw auditError;
    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "vendor_approved",
      targetUserId: userId,
      targetApplicationUserId: userId,
      notes: `Suspension lifted. ${note}`,
    });
  }

  refreshAdminPages();
}

/**
 * Asks a pending applicant to send part of their application again, instead
 * of rejecting it. The application stays pending; the vendor sees the note
 * on /vendor/pending and can upload new files there.
 */
export async function requestVendorChanges(
  userId: string,
  items: string[],
  note: string,
): Promise<void> {
  const adminUser = await requireAdmin();
  const message = cleanReason(note);
  const requested = changeItems(items);
  if (requested.length === 0) {
    throw new Error("Choose at least one document to request again.");
  }
  const application = await getApplication(userId);
  if (application.status !== "pending_review" && application.status !== "pending") {
    throw new Error("Changes can only be requested on applications waiting for review.");
  }

  const { error } = await adminClient()
    .from("fernami_vendor_applications")
    .update({
      changes_requested_at: new Date().toISOString(),
      changes_requested_by: adminUser.id,
      changes_requested_note: message,
      changes_requested_items: requested,
    })
    .eq("user_id", userId);

  if (error) {
    throw new Error(`Could not request changes: ${error.message}`);
  }

  await recordAdminAudit({
    adminUserId: adminUser.id,
    action: "vendor_changes_requested",
    targetUserId: userId,
    targetApplicationUserId: userId,
    notes: message,
    metadata: { items: requested },
  });

  refreshAdminPages();
}

export type DecisionState = { ok: boolean; message: string } | null;

const DONE: Record<string, string> = {
  approve: "Vendor approved. Their kitchen stays closed until they open it.",
  reject: "Application rejected. The vendor can see your reason.",
  changes: "Request sent. The vendor sees your comment and can upload new files.",
  suspend: "Vendor suspended and closed to new orders.",
  reinstate: "Suspension undone. The vendor can open their kitchen again.",
};

/** Form wrapper for the decision buttons on /admin/vendors/[id]. */
export async function decideVendor(
  _previous: DecisionState,
  formData: FormData,
): Promise<DecisionState> {
  const intent = String(formData.get("intent") || "");
  const userId = String(formData.get("userId") || "");
  const note = String(formData.get("note") || "");
  try {
    switch (intent) {
      case "approve":
        await approveVendor(userId);
        break;
      case "reject":
        await rejectVendor(userId, note);
        break;
      case "changes":
        await requestVendorChanges(userId, formData.getAll("items").map(String), note);
        break;
      case "suspend":
        await suspendVendor(userId, note);
        break;
      case "reinstate":
        await reinstateVendor(userId, note);
        break;
      default:
        return { ok: false, message: "Unknown action." };
    }
  } catch (error) {
    console.error("Vendor decision failed:", error);
    return {
      ok: false,
      message: error instanceof Error ? error.message : "That didn't work. Please try again.",
    };
  }
  return { ok: true, message: DONE[intent] };
}
