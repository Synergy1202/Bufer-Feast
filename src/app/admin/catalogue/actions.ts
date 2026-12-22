"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { recordAdminAudit } from "@/lib/server/audit";
import { requireAdmin } from "@/lib/server/auth";

export type ModerationState = { ok: boolean; message: string } | null;

/**
 * Hides a published dish from customers (intent "hide", with a reason the
 * vendor sees), or publishes a hidden one again (intent "restore"). Hiding
 * sets the dish back to draft, so every customer page leaves it out; orders
 * already placed aren't affected.
 */
export async function moderateDish(
  _previous: ModerationState,
  formData: FormData,
): Promise<ModerationState> {
  const intent = String(formData.get("intent") || "");
  const menuId = String(formData.get("menuId") || "");
  const reason = String(formData.get("reason") || "").trim();

  try {
    const adminUser = await requireAdmin();
    const admin = adminClient();
    const { data: dish, error } = await admin
      .from("menus")
      .select("id, title, vendor_id, status, hidden_at, allergens")
      .eq("id", menuId)
      .maybeSingle();
    if (error) throw error;
    if (!dish) return { ok: false, message: "This dish no longer exists." };

    if (intent === "hide") {
      if (dish.status !== "published") {
        return { ok: false, message: "Only live dishes can be hidden. Refresh the page to see its current state." };
      }
      if (reason.length < 5 || reason.length > 1000) {
        return { ok: false, message: "Give the vendor a reason of at least 5 characters." };
      }
      const { data: updated, error: updateError } = await admin
        .from("menus")
        .update({
          status: "draft",
          hidden_at: new Date().toISOString(),
          hidden_by: adminUser.id,
          hidden_reason: reason,
        })
        .eq("id", menuId)
        .eq("status", "published")
        .select("id");
      if (updateError) throw updateError;
      if (!updated?.length) {
        return { ok: false, message: "This dish changed while you were looking. Refresh the page and check it again." };
      }
      await recordAdminAudit({
        adminUserId: adminUser.id,
        action: "dish_hidden",
        targetUserId: dish.vendor_id as string,
        notes: reason,
        metadata: { menu_id: menuId, title: dish.title },
      });
    } else if (intent === "restore") {
      if (!dish.hidden_at || dish.status === "published") {
        return { ok: false, message: "This dish isn't hidden. Refresh the page to see its current state." };
      }
      if (!String(dish.allergens ?? "").trim()) {
        return { ok: false, message: "This dish has no allergen answer, so it can't go live. The vendor needs to add one." };
      }
      const { error: updateError } = await admin
        .from("menus")
        .update({ status: "published", hidden_at: null, hidden_by: null, hidden_reason: null })
        .eq("id", menuId);
      if (updateError) throw updateError;
      await recordAdminAudit({
        adminUserId: adminUser.id,
        action: "dish_restored",
        targetUserId: dish.vendor_id as string,
        notes: reason || null,
        metadata: { menu_id: menuId, title: dish.title },
      });
    } else {
      return { ok: false, message: "Unknown action." };
    }
  } catch (error) {
    console.error("Dish moderation failed:", error);
    return {
      ok: false,
      message:
        error instanceof Error && error.message.includes("audit log")
          ? error.message
          : "That didn't work. Please try again.",
    };
  }

  // Customer pages (home, kitchens, storefronts, dish pages), the vendor's
  // catalogue and the admin pages all show the dish.
  revalidatePath("/", "layout");
  return {
    ok: true,
    message:
      intent === "hide"
        ? "Dish hidden. The vendor sees your reason in their catalogue."
        : "Dish published again.",
  };
}
