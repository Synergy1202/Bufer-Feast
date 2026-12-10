import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { readDeliveryPlan } from "@/lib/delivery-plan";
import {
  Storefront,
  type StorefrontMenu,
  type StorefrontVendor,
} from "./storefront";

export const dynamic = "force-dynamic";

type MenuRow = Omit<StorefrontMenu, "price_per_serving"> & {
  price_per_serving: number | string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadStorefront(id: string) {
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

export default async function KitchenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const result = await loadStorefront(id);
  if (result.status === "missing") notFound();

  return (
    <Storefront
      vendor={result.status === "ok" ? result.vendor : null}
      menus={result.status === "ok" ? result.menus : []}
      loadFailed={
        result.status === "failed" ||
        (result.status === "ok" && result.menusFailed)
      }
      plan={readDeliveryPlan(query)}
      hasPlan={typeof query.guests === "string"}
    />
  );
}
