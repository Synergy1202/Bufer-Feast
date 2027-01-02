import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";
import { notFound } from "next/navigation";
import { readDeliveryPlan } from "@/lib/delivery-plan";
import { type Dish, DishDetails, type DishKitchen } from "./dish-details";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LoadResult =
  | { status: "ok"; dish: Dish; kitchen: DishKitchen }
  | { status: "missing" }
  | { status: "failed" };

async function loadDish(id: string): Promise<LoadResult> {
  const { url, key } = publicSupabaseEnv();
  if (!url || !key) return { status: "failed" };

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const menu = await supabase
      .from("menus")
      .select(
        "id, vendor_id, title, description, category, base_servings, price_per_serving, image_url, allergens, min_order_quantity, max_supply_limit, cut_off_time",
      )
      .eq("id", id)
      .eq("status", "published")
      .maybeSingle();

    if (menu.error) {
      console.error("Error fetching dish:", menu.error.message);
      return { status: "failed" };
    }
    if (!menu.data) return { status: "missing" };

    // Only approved kitchens appear in this view, so a dish from a kitchen
    // that isn't approved is treated as missing.
    const vendor = await supabase
      .from("public_vendor_profiles")
      .select("id, display_name, is_open, opening_hours")
      .eq("id", menu.data.vendor_id)
      .maybeSingle();

    if (vendor.error) {
      console.error("Error fetching kitchen:", vendor.error.message);
      return { status: "failed" };
    }
    if (!vendor.data) return { status: "missing" };

    const price = Number(menu.data.price_per_serving);
    if (!Number.isFinite(price)) return { status: "missing" };

    return {
      status: "ok",
      dish: { ...menu.data, price_per_serving: price },
      kitchen: {
        id: vendor.data.id,
        name: vendor.data.display_name?.trim() || "Local kitchen",
        isOpen: vendor.data.is_open !== false,
        openingHours: vendor.data.opening_hours,
      },
    };
  } catch (error) {
    console.error("Error fetching dish:", error);
    return { status: "failed" };
  }
}

export default async function DishPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const result = await loadDish(id);
  if (result.status === "missing") notFound();

  return (
    <DishDetails
      dish={result.status === "ok" ? result.dish : null}
      kitchen={result.status === "ok" ? result.kitchen : null}
      plan={readDeliveryPlan(query)}
      hasPlan={typeof query.guests === "string"}
    />
  );
}
