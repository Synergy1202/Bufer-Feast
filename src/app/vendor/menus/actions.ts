"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminClient } from "@/lib/server/admin";
import { requireVendor } from "@/lib/server/auth";
import { CATEGORIES } from "./catalogue";

const MENU_BUCKET = "menu-images";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getFileExtension(file: File) {
  return (
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "bin"
  );
}

function imageProblem(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "The photo must be a JPG, PNG or WebP file.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "The photo must be 5 MB or smaller.";
  }
  return null;
}

/** Storage path of an image from its public URL, or null if it isn't ours. */
function storagePath(publicUrl: string | null) {
  const marker = `/${MENU_BUCKET}/`;
  const index = publicUrl?.indexOf(marker) ?? -1;
  return publicUrl && index >= 0
    ? decodeURIComponent(publicUrl.slice(index + marker.length))
    : null;
}

async function uploadMenuImage(vendorId: string, file: File) {
  const admin = adminClient();
  const path = `${vendorId}/${Date.now()}-${crypto.randomUUID()}.${getFileExtension(file)}`;
  const { error } = await admin.storage
    .from(MENU_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`Could not upload the photo: ${error.message}`);
  return admin.storage.from(MENU_BUCKET).getPublicUrl(path).data.publicUrl;
}

function refresh(vendorId: string, menuId?: string) {
  revalidatePath("/vendor/menus");
  if (menuId) {
    revalidatePath(`/vendor/menus/${menuId}/edit`);
    revalidatePath(`/menus/${menuId}`);
  }
  revalidatePath(`/kitchens/${vendorId}`);
  revalidatePath("/kitchens");
  revalidatePath("/");
}

export type MenuFormState = {
  error: string;
  fields?: Partial<Record<MenuField, string>>;
  saved?: "draft" | "published";
};

type MenuField =
  | "title"
  | "category"
  | "price_per_serving"
  | "min_order_quantity"
  | "max_supply_limit"
  | "allergens"
  | "image";

function whole(formData: FormData, name: string) {
  const raw = String(formData.get(name) ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : Number.NaN;
}

/** Create or update a dish. `intent` decides whether it is published. */
export async function saveMenu(
  _previous: MenuFormState,
  formData: FormData,
): Promise<MenuFormState> {
  const vendor = await requireVendor();
  const admin = adminClient();

  const menuId = String(formData.get("menu_id") ?? "");
  const publish = formData.get("intent") === "publish";
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const price = whole(formData, "price_per_serving");
  const minimum = whole(formData, "min_order_quantity");
  const maximum = whole(formData, "max_supply_limit");
  const cutOff = String(formData.get("cut_off_time") ?? "").trim();
  const allergens = String(formData.get("allergens") ?? "").trim();
  const image = formData.get("image");
  const hasImage = image instanceof File && image.size > 0;

  const fields: MenuFormState["fields"] = {};
  if (!title) fields.title = "Give the dish a name.";
  else if (title.length > 120) fields.title = "Keep the name under 120 characters.";
  // Older dishes may carry a category that's no longer offered; keep it.
  const keptCategory = String(formData.get("current_category") ?? "");
  if (
    !(CATEGORIES as readonly string[]).includes(category) &&
    !(category && category === keptCategory)
  ) {
    fields.category = "Choose a category.";
  }
  if (price === null || Number.isNaN(price) || price < 100) {
    fields.price_per_serving = "Enter a price of at least ₦100, in whole naira.";
  }
  if (minimum === null || Number.isNaN(minimum) || minimum < 1) {
    fields.min_order_quantity = "Enter at least 1 serving.";
  }
  if (maximum !== null && (Number.isNaN(maximum) || maximum < 1)) {
    fields.max_supply_limit = "Enter a whole number, or leave it empty.";
  } else if (maximum !== null && minimum !== null && maximum < minimum) {
    fields.max_supply_limit = "This can't be less than the minimum order.";
  }
  if (cutOff && !/^\d{2}:\d{2}$/.test(cutOff)) {
    return { error: "Enter the cut-off as a time, such as 10:00." };
  }
  if (publish && !allergens) {
    fields.allergens =
      "Choose the allergens in this dish, or “None of these”, before publishing.";
  }
  if (hasImage) {
    const problem = imageProblem(image);
    if (problem) fields.image = problem;
  }
  if (Object.keys(fields).length > 0) {
    return { error: "Check the highlighted fields.", fields };
  }

  let existing: { id: string; image_url: string | null } | null = null;
  if (menuId) {
    if (!UUID.test(menuId)) return { error: "This dish couldn't be found." };
    const { data, error } = await admin
      .from("menus")
      .select("id, image_url")
      .eq("id", menuId)
      .eq("vendor_id", vendor.id)
      .maybeSingle();
    if (error) return { error: "We couldn't load this dish. Please try again." };
    if (!data) return { error: "This dish couldn't be found." };
    existing = data as { id: string; image_url: string | null };
  }

  let imageUrl = existing?.image_url ?? null;
  try {
    if (hasImage) imageUrl = await uploadMenuImage(vendor.id, image);
  } catch (error) {
    console.error("Menu photo upload failed", error);
    return { error: "We couldn't upload the photo. Please try again." };
  }

  const values = {
    title,
    description: description || null,
    category,
    // Pricing is per serving; base_servings is kept equal to the minimum.
    base_servings: minimum,
    price_per_serving: price,
    min_order_quantity: minimum,
    max_supply_limit: maximum,
    cut_off_time: cutOff || null,
    allergens: allergens || null,
    image_url: imageUrl,
    status: publish ? "published" : "draft",
  };

  const { data: saved, error } = existing
    ? await admin
        .from("menus")
        .update(values)
        .eq("id", existing.id)
        .eq("vendor_id", vendor.id)
        .select("id")
        .single()
    : await admin
        .from("menus")
        .insert({ ...values, vendor_id: vendor.id })
        .select("id")
        .single();

  if (error || !saved) {
    console.error("Menu save failed", error);
    return { error: "We couldn't save this dish. Please try again." };
  }

  // Publishing again ends an admin's hide (see /admin/catalogue). Done on its
  // own so saving still works where 202612190002_dish_moderation.sql hasn't
  // been run and these columns don't exist yet.
  if (publish && existing) {
    const { error: clearError } = await admin
      .from("menus")
      .update({ hidden_at: null, hidden_by: null, hidden_reason: null })
      .eq("id", existing.id)
      .eq("vendor_id", vendor.id);
    if (clearError) console.warn("Hidden flag not cleared:", clearError.message);
  }

  if (hasImage && existing?.image_url && existing.image_url !== imageUrl) {
    const oldPath = storagePath(existing.image_url);
    if (oldPath) await admin.storage.from(MENU_BUCKET).remove([oldPath]);
  }

  refresh(vendor.id, saved.id);
  if (!existing) redirect(`/vendor/menus/${saved.id}/edit?saved=${values.status}`);
  return { error: "", saved: publish ? "published" : "draft" };
}

export type CatalogueActionState = { error: string };

export async function deleteMenu(
  _previous: CatalogueActionState,
  formData: FormData,
): Promise<CatalogueActionState> {
  const vendor = await requireVendor();
  const menuId = String(formData.get("menu_id") ?? "");
  const admin = adminClient();

  const { data: menu } = await admin
    .from("menus")
    .select("id, image_url")
    .eq("id", menuId)
    .eq("vendor_id", vendor.id)
    .maybeSingle();
  if (!menu) return { error: "This dish couldn't be found." };

  const { error } = await admin
    .from("menus")
    .delete()
    .eq("id", menuId)
    .eq("vendor_id", vendor.id);
  if (error) {
    console.error("Menu delete failed", error);
    return {
      error:
        "This dish couldn't be deleted, probably because it has past orders. Unpublish it instead so customers can't order it.",
    };
  }

  const path = storagePath(menu.image_url as string | null);
  if (path) await admin.storage.from(MENU_BUCKET).remove([path]);

  refresh(vendor.id, menuId);
  redirect("/vendor/menus");
}
