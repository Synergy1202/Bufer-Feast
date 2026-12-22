"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { requireVendor } from "@/lib/server/auth";

// Logos sit in the public bucket that already holds dish photos.
const BUCKET = "menu-images";
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type LogoState = { ok: boolean; message: string; logoUrl: string | null } | null;

/** Storage path of a logo from its public URL, or null if it isn't ours. */
function storagePath(publicUrl: string | null) {
  const marker = `/${BUCKET}/`;
  const index = publicUrl?.indexOf(marker) ?? -1;
  return publicUrl && index >= 0
    ? decodeURIComponent(publicUrl.slice(index + marker.length))
    : null;
}

function refresh(vendorId: string) {
  revalidatePath("/vendor/settings");
  revalidatePath("/kitchens");
  revalidatePath(`/kitchens/${vendorId}`);
  revalidatePath("/");
}

/**
 * Uploads, replaces or removes the kitchen's logo (the submit button's
 * "intent" says which). Customers see the logo as the kitchen's cover picture.
 */
export async function updateKitchenLogo(
  previous: LogoState,
  formData: FormData,
): Promise<LogoState> {
  const vendor = await requireVendor();
  const admin = adminClient();
  const current = previous?.logoUrl ?? null;

  const { data: profile, error: readError } = await admin
    .from("profiles")
    .select("logo_url")
    .eq("id", vendor.id)
    .single();
  if (readError) {
    console.error("Kitchen logo read error:", readError.message);
    return {
      ok: false,
      message: "Logos aren't switched on yet. Please try again later.",
      logoUrl: current,
    };
  }
  const oldUrl = (profile?.logo_url as string | null) ?? null;
  const oldPath = storagePath(oldUrl);

  if (formData.get("intent") === "remove") {
    if (!oldUrl) return { ok: true, message: "There's no logo to remove.", logoUrl: null };
    const { error } = await admin.from("profiles").update({ logo_url: null }).eq("id", vendor.id);
    if (error) {
      console.error("Kitchen logo remove error:", error.message);
      return { ok: false, message: "Your logo could not be removed. Please try again.", logoUrl: oldUrl };
    }
    if (oldPath) await admin.storage.from(BUCKET).remove([oldPath]);
    refresh(vendor.id);
    return { ok: true, message: "Logo removed. Customers now see your first dish photo.", logoUrl: null };
  }

  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Choose a picture to upload.", logoUrl: oldUrl };
  }
  const extension = TYPES[file.type];
  if (!extension) {
    return { ok: false, message: "The logo must be a JPG, PNG or WebP picture.", logoUrl: oldUrl };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, message: "The logo must be 2 MB or smaller.", logoUrl: oldUrl };
  }

  const path = `${vendor.id}/logo-${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    console.error("Kitchen logo upload error:", uploadError.message);
    return { ok: false, message: "Your logo could not be uploaded. Please try again.", logoUrl: oldUrl };
  }
  const logoUrl = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  const { error: saveError } = await admin
    .from("profiles")
    .update({ logo_url: logoUrl })
    .eq("id", vendor.id);
  if (saveError) {
    await admin.storage.from(BUCKET).remove([path]);
    console.error("Kitchen logo save error:", saveError.message);
    return { ok: false, message: "Your logo could not be saved. Please try again.", logoUrl: oldUrl };
  }

  if (oldPath) await admin.storage.from(BUCKET).remove([oldPath]);
  refresh(vendor.id);
  return { ok: true, message: "Logo saved. Customers now see it as your kitchen's picture.", logoUrl };
}
