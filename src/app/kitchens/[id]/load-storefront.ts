import { createClient } from "@supabase/supabase-js";
import type { StorefrontMenu, StorefrontVendor } from "./storefront";

type MenuRow = Omit<StorefrontMenu, "price_per_serving"> & {
  price_per_serving: number | string;
};

export const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadStorefront(id: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { status: "failed" as const };

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const [vendor, menus] = await Promise.all([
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
    ]);

    if (vendor.error) {
      console.error("Error fetching kitchen:", vendor.error.message);
      return { status: "failed" as const };
    }
    if (!vendor.data) return { status: "missing" as const };
    if (menus.error) {
      console.error("Error fetching menus:", menus.error.message);
    }

    return {
      status: "ok" as const,
      vendor: vendor.data as StorefrontVendor,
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
