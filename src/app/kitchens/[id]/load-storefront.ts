import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";
import { adminClient } from "@/lib/server/admin";
import { loadKitchenCovers } from "@/lib/kitchen-covers";
import type { StorefrontMenu, StorefrontVendor } from "./storefront";

type MenuRow = Omit<StorefrontMenu, "price_per_serving"> & {
  price_per_serving: number | string;
};

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadStorefront(id: string) {
  const { url, key } = publicSupabaseEnv();
  if (!url || !key) return { status: "failed" as const };

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const [vendor, menus, covers] = await Promise.all([
      supabase
        .from("public_vendor_profiles")
        .select(
          "id, display_name, vendor_type, location, is_open, opening_hours",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("menus")
        .select(
          "id, title, description, category, base_servings, price_per_serving, image_url, allergens, min_order_quantity, max_supply_limit, cut_off_time",
        )
        .eq("vendor_id", id)
        .eq("status", "published")
        .order("created_at", { ascending: false }),
      loadKitchenCovers(supabase, [id]),
    ]);

    if (vendor.error) {
      console.error("Error fetching kitchen:", vendor.error.message);
      return { status: "failed" as const };
    }
    if (!vendor.data) return { status: "missing" as const };
    if (menus.error) {
      console.error("Error fetching menus:", menus.error.message);
    }

    // Only load the public bio for vendors who passed the approved public view.
    // Never send identity, bank, document or address-coordinate fields to the storefront.
    const [about, reviews] = await Promise.all([
      Promise.resolve().then(() => adminClient().from("profiles").select("bio").eq("id", id).eq("role", "vendor").in("status", ["active", "approved"]).maybeSingle()).catch(() => null),
      supabase.from("vendor_reviews")
        .select("id, kitchen_rating, food_rating, comment, created_at", { count: "exact" })
        .eq("vendor_id", id)
        .eq("is_visible", true)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return {
      status: "ok" as const,
      vendor: { ...(vendor.data as StorefrontVendor), bio: about?.data?.bio ?? null, cover: covers.get(id) ?? null },
      reviews: reviews.error ? null : { total: reviews.count ?? (reviews.data ?? []).length, entries: reviews.data ?? [] },
      menus: ((menus.data ?? []) as MenuRow[])
        .map((menu) => ({
          ...menu,
          price_per_serving: Number(menu.price_per_serving),
        }))
        .filter((menu) => Number.isFinite(menu.price_per_serving)),
      menusFailed: Boolean(menus.error),
    };
  } catch (error) {
    console.error("Error fetching kitchen:", error);
    return { status: "failed" as const };
  }
}
