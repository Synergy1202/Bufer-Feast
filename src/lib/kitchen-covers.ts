import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The picture shown for a kitchen: its logo, or else one of its dish photos. */
export type KitchenCoverImage = { src: string; kind: "logo" | "dish" };

type Client = SupabaseClient;

let warnedAboutLogos = false;

/**
 * Cover pictures for the given kitchens: the kitchen's logo if it uploaded
 * one, otherwise the photo of its earliest published dish that has one.
 * Kitchens with neither are left out (they show the placeholder).
 */
export async function loadKitchenCovers(
  supabase: Client,
  vendorIds: string[],
): Promise<Map<string, KitchenCoverImage>> {
  const covers = new Map<string, KitchenCoverImage>();
  if (vendorIds.length === 0) return covers;

  const [logos, dishes] = await Promise.all([
    supabase.from("public_vendor_logos").select("id, logo_url").in("id", vendorIds),
    supabase
      .from("menus")
      .select("vendor_id, image_url")
      .eq("status", "published")
      .in("vendor_id", vendorIds)
      .order("created_at", { ascending: true }),
  ]);

  if (dishes.error) {
    console.error("Error fetching dish photos:", dishes.error.message);
  }
  for (const dish of (dishes.data ?? []) as { vendor_id: string; image_url: string | null }[]) {
    if (dish.image_url && !covers.has(dish.vendor_id)) {
      covers.set(dish.vendor_id, { src: dish.image_url, kind: "dish" });
    }
  }

  // Logos need supabase/migrations/202612180001_vendor_logos.sql. Until it is
  // run this query fails and kitchens keep their dish photos.
  if (logos.error) {
    if (!warnedAboutLogos) {
      warnedAboutLogos = true;
      console.warn("Kitchen logos unavailable:", logos.error.message);
    }
  }
  for (const logo of (logos.data ?? []) as { id: string; logo_url: string | null }[]) {
    if (logo.logo_url) covers.set(logo.id, { src: logo.logo_url, kind: "logo" });
  }

  return covers;
}
