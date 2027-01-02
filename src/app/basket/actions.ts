"use server";

import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";

export type BasketMenu = {
  id: string;
  vendor_id: string;
  title: string;
  price_per_serving: number;
  base_servings: number | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
};

export type BasketKitchen = {
  id: string;
  name: string;
  isOpen: boolean;
  openingHours: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Current prices, limits and kitchen status for the dishes in a basket, so the
 * basket can flag what checkout would reject. Unpublished dishes and dishes
 * from kitchens that aren't approved are simply missing from the result.
 * Returns null when the lookup fails.
 */
export async function basketDetails(
  menuIds: string[],
): Promise<{ menus: BasketMenu[]; kitchens: BasketKitchen[] } | null> {
  const ids = [...new Set(menuIds)].filter((id) => UUID.test(id)).slice(0, 100);
  if (ids.length === 0) return { menus: [], kitchens: [] };

  const { url, key } = publicSupabaseEnv();
  if (!url || !key) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const menus = await supabase
      .from("menus")
      .select(
        "id, vendor_id, title, price_per_serving, base_servings, min_order_quantity, max_supply_limit, cut_off_time",
      )
      .in("id", ids)
      .eq("status", "published");
    if (menus.error) {
      console.error("Error fetching basket dishes:", menus.error.message);
      return null;
    }

    const vendorIds = [
      ...new Set((menus.data ?? []).map((menu) => menu.vendor_id)),
    ];
    const vendors = vendorIds.length
      ? await supabase
          .from("public_vendor_profiles")
          .select("id, display_name, is_open, opening_hours")
          .in("id", vendorIds)
      : { data: [], error: null };
    if (vendors.error) {
      console.error("Error fetching basket kitchens:", vendors.error.message);
      return null;
    }

    const kitchens = (vendors.data ?? []).map((vendor) => ({
      id: vendor.id as string,
      name: (vendor.display_name as string | null)?.trim() || "Local kitchen",
      isOpen: vendor.is_open !== false,
      openingHours: vendor.opening_hours ?? null,
    }));
    const approved = new Set(kitchens.map((kitchen) => kitchen.id));

    return {
      kitchens,
      menus: (menus.data ?? [])
        .filter((menu) => approved.has(menu.vendor_id))
        .map((menu) => ({
          ...menu,
          price_per_serving: Number(menu.price_per_serving),
        }))
        .filter((menu) => Number.isFinite(menu.price_per_serving)),
    };
  } catch (error) {
    console.error("Error fetching basket details:", error);
    return null;
  }
}
