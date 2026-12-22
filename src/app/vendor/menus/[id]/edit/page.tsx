import type { Metadata } from "next";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { authClient, requireVendor } from "@/lib/server/auth";
import { loadHiddenDishes } from "@/lib/server/dish-moderation";
import { VendorPage } from "../../../vendor-page";
import { DishForm } from "../../dish-form";
import { DeleteDish } from "./delete-dish";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Edit dish" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditDishPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const vendor = await requireVendor();
  const back = { href: "/vendor/menus", label: "Catalogue" };

  const client = await authClient();
  const { data: menu, error } = UUID.test(id)
    ? await client
        .from("menus")
        .select(
          "id, title, description, category, price_per_serving, base_servings, min_order_quantity, max_supply_limit, cut_off_time, allergens, image_url, status",
        )
        .eq("id", id)
        .eq("vendor_id", vendor.id)
        .maybeSingle()
    : { data: null, error: null };
  if (error) throw new Error(`Could not load the dish: ${error.message}`);

  if (!menu) {
    return (
      <VendorPage title="Dish not found" back={back}>
        <Card className="md:p-5">
          <p className="type-body-m text-fg-secondary">
            This dish doesn't exist or isn't in your catalogue.
          </p>
        </Card>
      </VendorPage>
    );
  }

  const hidden =
    menu.status === "published"
      ? undefined
      : (await loadHiddenDishes(client, [menu.id])).get(menu.id);

  const saved =
    query.saved === "published" || query.saved === "draft" ? query.saved : null;

  return (
    <VendorPage title="Edit dish" back={back}>
      {hidden && !saved && (
        <Alert tone="danger" title="Bufer Feast hid this dish from customers" role="alert">
          {hidden.reason && <span className="block">{hidden.reason}</span>}
          <span className="block">
            Make the change we asked for, then choose Save and publish to
            show it again.
          </span>
        </Alert>
      )}
      <DishForm
        savedNotice={saved}
        dish={{
          id: menu.id,
          title: menu.title ?? "",
          description: menu.description ?? "",
          category: menu.category ?? "",
          price_per_serving: menu.price_per_serving,
          min_order_quantity: menu.min_order_quantity || menu.base_servings,
          max_supply_limit: menu.max_supply_limit,
          cut_off_time: menu.cut_off_time,
          allergens: menu.allergens,
          image_url: menu.image_url,
          status: menu.status,
        }}
      />
      <DeleteDish menuId={menu.id} title={menu.title ?? "this dish"} />
    </VendorPage>
  );
}
