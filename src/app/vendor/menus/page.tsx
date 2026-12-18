import { Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { chipClasses } from "@/components/ds/chip";
import { StatusBadge } from "@/components/ds/status-badge";
import { cutoffTime, naira, servingsLabel } from "@/lib/menu-rules";
import { authClient, requireVendor } from "@/lib/server/auth";
import { loadHiddenDishes } from "@/lib/server/dish-moderation";
import { VendorPage } from "../vendor-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Catalogue" };

type MenuRow = {
  id: string;
  title: string;
  category: string | null;
  price_per_serving: number | null;
  base_servings: number | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
  status: string | null;
  allergens: string | null;
};

export default async function VendorMenusPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const vendor = await requireVendor();
  const client = await authClient();
  const [{ data, error }, query] = await Promise.all([
    client
      .from("menus")
      .select(
        "id, title, category, price_per_serving, base_servings, min_order_quantity, max_supply_limit, cut_off_time, status, allergens",
      )
      .eq("vendor_id", vendor.id)
      .order("created_at", { ascending: false }),
    searchParams,
  ]);
  if (error) throw new Error(`Could not load your dishes: ${error.message}`);
  const menus = (data ?? []) as MenuRow[];
  // Dishes an admin hid; they are drafts again until the vendor publishes them.
  const hiddenInfo = await loadHiddenDishes(
    client,
    menus.filter((menu) => menu.status !== "published").map((menu) => menu.id),
  );
  const hiddenMenus = menus.filter((menu) => hiddenInfo.has(menu.id));

  const categories = [
    ...new Set(menus.map((menu) => menu.category).filter(Boolean)),
  ] as string[];
  const active =
    typeof query.category === "string" && categories.includes(query.category)
      ? query.category
      : null;
  const shown = active
    ? menus.filter((menu) => menu.category === active)
    : menus;
  const missingAllergens = menus.filter(
    (menu) => menu.status === "published" && !menu.allergens?.trim(),
  ).length;

  return (
    <VendorPage
      title="Catalogue"
      meta={
        <Link href="/vendor/menus/new" className={buttonClasses({ size: "m" })}>
          <Plus size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          New dish
        </Link>
      }
    >
      {menus.length === 0 ? (
        <Card className="flex flex-col items-start gap-3 md:p-5">
          <h2 className="type-heading-s text-fg">No dishes yet</h2>
          <p className="type-body-m text-fg-secondary">
            Add your first dish. Save it as a draft until you're happy, then
            publish it so customers can order it.
          </p>
          <Link href="/vendor/menus/new" className={buttonClasses({ size: "m" })}>
            Add a dish
          </Link>
        </Card>
      ) : (
        <>
          {categories.length > 1 && (
            <nav aria-label="Filter by category" className="flex flex-wrap gap-2">
              <Link
                href="/vendor/menus"
                aria-current={!active ? "page" : undefined}
                className={chipClasses({ selected: !active, size: "compact" })}
              >
                All · {menus.length}
              </Link>
              {categories.map((category) => (
                <Link
                  key={category}
                  href={`/vendor/menus?category=${encodeURIComponent(category)}`}
                  aria-current={active === category ? "page" : undefined}
                  className={chipClasses({
                    selected: active === category,
                    size: "compact",
                  })}
                >
                  {category}
                </Link>
              ))}
            </nav>
          )}

          {hiddenMenus.length > 0 && (
            <div role="alert" className="type-body-s flex items-start gap-2 rounded-card bg-danger-subtle p-3.5 text-fg">
              <TriangleAlert size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden className="mt-px shrink-0 text-danger" />
              <div className="flex flex-col gap-1.5">
                <span className="type-body-s-strong">
                  {hiddenMenus.length === 1
                    ? "Bufer Feast hid 1 dish from customers"
                    : `Bufer Feast hid ${hiddenMenus.length} dishes from customers`}
                </span>
                <ul className="flex flex-col gap-1">
                  {hiddenMenus.map((menu) => (
                    <li key={menu.id}>
                      <Link
                        href={`/vendor/menus/${menu.id}/edit`}
                        className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
                      >
                        {menu.title}
                      </Link>
                      {hiddenInfo.get(menu.id)?.reason ? `: ${hiddenInfo.get(menu.id)?.reason}` : ""}
                    </li>
                  ))}
                </ul>
                <span>Fix what we asked for, then publish the dish again.</span>
              </div>
            </div>
          )}

          {missingAllergens > 0 && (
            <div className="type-body-s flex items-start gap-2 rounded-card bg-warning-subtle p-3.5 text-fg">
              <TriangleAlert size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden className="mt-px shrink-0 text-warning" />
              {missingAllergens === 1 ? "1 published dish has" : `${missingAllergens} published dishes have`}{" "}
              no allergen information. Customers see “None declared”. Open the
              dish and choose its allergens.
            </div>
          )}

          <Card className="overflow-x-auto p-0 md:p-0">
            <table className="w-full min-w-[720px] text-left">
              <caption className="sr-only">Your dishes</caption>
              <thead className="bg-quiet">
                <tr className="type-body-s text-fg-secondary">
                  <th scope="col" className="px-4 py-3 font-normal md:px-5">Dish</th>
                  <th scope="col" className="px-4 py-3 font-normal">Category</th>
                  <th scope="col" className="px-4 py-3 font-normal">Per serving</th>
                  <th scope="col" className="px-4 py-3 font-normal">Order size</th>
                  <th scope="col" className="px-4 py-3 font-normal">Same-day cut-off</th>
                  <th scope="col" className="px-4 py-3 font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((menu) => {
                  const min = menu.min_order_quantity || menu.base_servings || 1;
                  const published = menu.status === "published";
                  return (
                    <tr key={menu.id} className="type-body-s text-fg">
                      <th scope="row" className="px-4 py-3 md:px-5">
                        <Link
                          href={`/vendor/menus/${menu.id}/edit`}
                          className="focus-ring type-body-s-strong rounded-sm text-fg hover:text-fg-action hover:underline"
                        >
                          {menu.title}
                        </Link>
                      </th>
                      <td className="px-4 py-3 text-fg-secondary">{menu.category || "–"}</td>
                      <td className="px-4 py-3">
                        {naira.format(Number(menu.price_per_serving || 0))}
                      </td>
                      <td className="px-4 py-3">
                        {menu.max_supply_limit
                          ? `${min}–${menu.max_supply_limit} servings`
                          : `From ${servingsLabel(min)}`}
                      </td>
                      <td className="px-4 py-3">{cutoffTime(menu) ?? "None"}</td>
                      <td className="px-4 py-3">
                        {hiddenInfo.has(menu.id) ? (
                          <StatusBadge status="Suspended" label="Hidden by Bufer Feast" />
                        ) : (
                          <StatusBadge status={published ? "Published" : "Draft"} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
          <p className="type-body-s text-fg-secondary">
            Only published dishes appear on your kitchen page. Open a dish to
            edit, publish, unpublish or delete it.
          </p>
        </>
      )}
    </VendorPage>
  );
}
