"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
export async function markFlagReviewed(formData: FormData) {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await adminClient().from("kitchen_message_flags")
    .update({ reviewed_at: new Date().toISOString(), reviewed_by: admin.id }).eq("id", id).is("reviewed_at", null);
  if (error) throw new Error("Could not mark this flag reviewed.");
  revalidatePath("/admin/chat-flags");
}
