import type { Metadata } from "next";
import { requireVendor } from "@/lib/server/auth";
import { VendorPage } from "../../vendor-page";
import { DishForm } from "../dish-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New dish" };

export default async function NewDishPage() {
  await requireVendor();
  return (
    <VendorPage title="New dish" back={{ href: "/vendor/menus", label: "Catalogue" }}>
      <DishForm
        savedNotice={null}
        dish={{
          id: null,
          title: "",
          description: "",
          category: "",
          price_per_serving: null,
          min_order_quantity: null,
          max_supply_limit: null,
          cut_off_time: null,
          allergens: null,
          image_url: null,
          status: "draft",
        }}
      />
    </VendorPage>
  );
}
