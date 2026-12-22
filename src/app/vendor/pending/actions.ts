"use server";

import { redirect } from "next/navigation";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { verifiedCustomer } from "@/lib/server/auth";
import {
  CHANGE_ITEMS,
  type ChangeItem,
  changeItems,
  hasOpenChangeRequest,
} from "@/lib/vendor-changes";
import { isApprovedVendorStatus } from "@/lib/vendor-status";

export type ResubmitState = { error: string };

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
// Same limit as the application form (signup/actions.ts).
const MAX_BYTES = 10 * 1024 * 1024;

function extension(file: File) {
  return (
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "bin"
  );
}

/**
 * Sends the files an admin asked for again (V05). Uploads them, points the
 * application and profile at the new files, closes the request and puts the
 * application back in the review queue.
 */
export async function resubmitDocuments(
  _previous: ResubmitState,
  formData: FormData,
): Promise<ResubmitState> {
  const user = await verifiedCustomer();
  if (!user) return { error: "Your session has ended. Sign in again to continue." };

  const admin = adminClient();

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return { error: "We couldn't check your account. Please try again." };
  if (profile?.role !== "vendor" || isApprovedVendorStatus(profile.status)) {
    return { error: "This account has no application waiting for changes." };
  }

  const { data: application, error: applicationError } = await admin
    .from("fernami_vendor_applications")
    .select("status, changes_requested_at, changes_requested_items, id_document_url, cac_document_url")
    .eq("user_id", user.id)
    .maybeSingle();
  if (applicationError || !application) {
    return { error: "We couldn't load your application. Please try again." };
  }
  if (!hasOpenChangeRequest(application)) {
    return { error: "There's nothing to resubmit. Your application is already with our team." };
  }

  const items = changeItems(application.changes_requested_items);
  const files = new Map<ChangeItem, File>();
  for (const item of items) {
    const value = formData.get(item);
    const { label } = CHANGE_ITEMS[item];
    if (!(value instanceof File) || value.size === 0) {
      return { error: `Choose a new file for your ${label}.` };
    }
    if (!ALLOWED_TYPES.includes(value.type)) {
      return { error: `Your ${label} must be a PDF, JPG or PNG file.` };
    }
    if (value.size > MAX_BYTES) {
      return { error: `Your ${label} must not be larger than 10 MB.` };
    }
    files.set(item, value);
  }

  // Upload first; nothing else changes if an upload fails.
  const uploaded: string[] = [];
  const update: Record<string, string> = {};
  const timestamp = Date.now();
  for (const [item, file] of files) {
    const { column, filePrefix } = CHANGE_ITEMS[item];
    const path = `${user.id}/${filePrefix}-${timestamp}.${extension(file)}`;
    const { error } = await admin.storage
      .from("vendor-documents")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) {
      if (uploaded.length) await admin.storage.from("vendor-documents").remove(uploaded);
      return { error: "We couldn't upload your file. Please try again." };
    }
    uploaded.push(path);
    update[column] = path;
  }

  const now = new Date().toISOString();
  const { error: saveError } = await admin
    .from("fernami_vendor_applications")
    .update({
      ...update,
      changes_requested_at: null,
      changes_requested_by: null,
      changes_requested_note: null,
      changes_requested_items: [],
      resubmitted_at: now,
    })
    .eq("user_id", user.id);
  if (saveError) {
    await admin.storage.from("vendor-documents").remove(uploaded);
    return { error: "We couldn't save your changes. Please try again." };
  }

  // The profile keeps its own copy of the document paths.
  const { error: profileSaveError } = await admin
    .from("profiles")
    .update(update)
    .eq("id", user.id)
    .eq("role", "vendor");
  if (profileSaveError) {
    console.error("Resubmitted documents not copied to profile:", profileSaveError.message);
  }

  // The files that were sent back are no longer needed; keep fewer copies of
  // ID documents. A failure here only leaves an unused private file.
  const replaced = items
    .map((item) => application[CHANGE_ITEMS[item].column] as string | null)
    .filter((path): path is string => Boolean(path));
  if (replaced.length) {
    const { error } = await admin.storage.from("vendor-documents").remove(replaced);
    if (error) console.error("Old vendor documents not removed:", error.message);
  }

  revalidatePath("/vendor/pending");
  revalidatePath("/admin/vendors", "layout");
  revalidatePath("/admin");
  return { error: "" };
}

/** Reopens an eligible rejected application without removing document-correction support. */
function policyNumber(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export async function reapplyVendor() {
  const user = await verifiedCustomer();
  if (!user) redirect("/login");

  const admin = adminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles").select("role,status").eq("id", user.id).maybeSingle();
  if (profileError || !profile || profile.role !== "vendor" || profile.status !== "rejected") {
    redirect("/vendor/pending?error=This+account+is+not+eligible+to+reapply.");
  }

  const maxResubmissions = policyNumber(process.env.VENDOR_MAX_RESUBMISSIONS, 2);
  const cooldownDays = policyNumber(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS, 7);
  const { error } = await admin.rpc("reapply_vendor_application", {
    p_user_id: user.id,
    p_max_resubmissions: maxResubmissions,
    p_cooldown_days: cooldownDays,
  });

  if (error) {
    console.error("[vendor-reapply] application resubmission failed", { code: error.code, message: error.message, userId: user.id });
    const message = /available after/i.test(error.message)
      ? "Your reapplication cooldown has not ended yet."
      : /permitted number/i.test(error.message)
        ? "You have reached the reapplication limit."
        : "We could not resubmit your application. Please contact support.";
    redirect(`/vendor/pending?error=${encodeURIComponent(message)}`);
  }

  revalidatePath("/vendor/pending");
  revalidatePath("/admin/vendors", "layout");
  revalidatePath("/admin");
  redirect("/vendor/pending?submitted=1");
}
