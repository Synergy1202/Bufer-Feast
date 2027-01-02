import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";
import { takingOrdersNow } from "@/lib/kitchen-schedule";
import { readDeliveryPlan } from "@/lib/delivery-plan";
import { loadKitchenCovers } from "@/lib/kitchen-covers";
import { KitchenResults, type KitchenSummary } from "./kitchen-results";

export const dynamic = "force-dynamic";

type MenuRow = {
  vendor_id: string;
  category: string | null;
  price_per_serving: number | string | null;
};

async function loadKitchens(): Promise<KitchenSummary[] | null> {
  const { url, key } = publicSupabaseEnv();
  if (!url || !key) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const [vendors, menus] = await Promise.all([
      supabase
        .from("public_vendor_profiles")
        .select("id, display_name, vendor_type, location, is_open, opening_hours")
        .order("display_name", { ascending: true }),
      supabase
        .from("menus")
        .select("vendor_id, category, price_per_serving")
        .eq("status", "published"),
    ]);

    if (vendors.error) {
      console.error("Error fetching kitchens:", vendors.error.message);
      return null;
    }
    if (menus.error) {
      console.error("Error fetching menus:", menus.error.message);
    }

    const byVendor = new Map<
      string,
      { categories: Set<string>; fromPrice: number | null }
    >();
    for (const menu of (menus.data ?? []) as MenuRow[]) {
      const entry = byVendor.get(menu.vendor_id) ?? {
        categories: new Set<string>(),
        fromPrice: null,
      };
      if (menu.category?.trim()) entry.categories.add(menu.category.trim());
      const price = Number(menu.price_per_serving);
      if (Number.isFinite(price) && price > 0) {
        entry.fromPrice =
          entry.fromPrice === null ? price : Math.min(entry.fromPrice, price);
      }
      byVendor.set(menu.vendor_id, entry);
    }

    const covers = await loadKitchenCovers(
      supabase,
      (vendors.data ?? []).map((vendor) => vendor.id),
    );

    return (vendors.data ?? []).map((vendor) => {
      const menu = byVendor.get(vendor.id);
      return {
        id: vendor.id,
        name: vendor.display_name?.trim() || "Local kitchen",
        vendorType: vendor.vendor_type,
        location: vendor.location,
        isOpen: takingOrdersNow(vendor.is_open, vendor.opening_hours),
        categories: menu ? [...menu.categories].sort() : [],
        fromPrice: menu?.fromPrice ?? null,
        cover: covers.get(vendor.id) ?? null,
      };
    });
  } catch (error) {
    console.error("Error fetching kitchens:", error);
    return null;
  }
}

export default async function KitchensPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [kitchens, params] = await Promise.all([loadKitchens(), searchParams]);

  return (
    <KitchenResults
      kitchens={kitchens ?? []}
      loadFailed={kitchens === null}
      plan={readDeliveryPlan(params)}
    />
  );
}
