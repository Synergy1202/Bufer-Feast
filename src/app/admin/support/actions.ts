"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";
import { isOpenSupport, loadSenders, loadSupportRequest } from "@/lib/server/support";

export type SupportState = { ok: boolean; message: string } | null;

const INTENTS = ["note", "close", "reopen"] as const;
type Intent = (typeof INTENTS)[number];

/**
 * Adds an internal note to a support message, closes it or opens it again.
 * Notes are for admins only: the sender never sees them. Replies go by email.
 */
export async function updateSupportRequest(
  _previous: SupportState,
  formData: FormData,
): Promise<SupportState> {
  const requestId = String(formData.get("requestId") || "");
  const intent = String(formData.get("intent") || "") as Intent;
  const note = String(formData.get("note") || "").trim();

  try {
    const adminUser = await requireAdmin();
    if (!INTENTS.includes(intent)) return { ok: false, message: "Choose what to do with this message." };
    if (note.length > 1000) return { ok: false, message: "Keep the note under 1,000 characters." };
    if (intent === "note" && note.length < 3) {
      return { ok: false, message: "Write the note first." };
    }

    const admin = adminClient();
    const request = await loadSupportRequest(admin, requestId);
    if (!request) return { ok: false, message: "This message couldn't be found." };
    const open = isOpenSupport(request);
    if (intent === "close" && !open) {
      return { ok: false, message: "This message is already closed. Refresh the page." };
    }
    if (intent === "reopen" && open) {
      return { ok: false, message: "This message is already open. Refresh the page." };
    }

    if (intent !== "note") {
      // Only change it if no one else has in the meantime.
      const { data: updated, error } = await admin
        .from("support_requests")
        .update({ status: intent === "close" ? "closed" : "open" })
        .eq("id", request.id)
        .eq("status", request.status ?? "open")
        .select("id");
      if (error) {
        if (error.code === "23514") {
          return {
            ok: false,
            message:
              "The database doesn't accept closed messages yet. Run 202612190005_support_requests.sql, then try again.",
          };
        }
        throw error;
      }
      if (!updated?.length) {
        return { ok: false, message: "Someone else changed this message. Refresh the page." };
      }
    }

    const sender = (await loadSenders(admin, [request.email])).values().next().value;
    await recordAdminAudit({
      adminUserId: adminUser.id,
      action: "support_ticket_updated",
      targetUserId: sender?.id ?? null,
      notes: note || null,
      metadata: {
        support_request_id: request.id,
        change: intent === "close" ? "closed" : intent === "reopen" ? "reopened" : "note",
      },
    });
  } catch (error) {
    console.error("Updating a support message failed:", error);
    return {
      ok: false,
      message:
        error instanceof Error && error.message.includes("audit log")
          ? "The message was updated, but the history couldn't be saved. Tell the developer."
          : "That didn't save. Check your connection and try again.",
    };
  }

  revalidatePath("/admin", "layout");
  return {
    ok: true,
    message:
      intent === "close" ? "Message closed." : intent === "reopen" ? "Message opened again." : "Note added.",
  };
}
