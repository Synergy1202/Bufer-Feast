import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { SampleImage } from "@/components/ds/sample-image";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { sampleFoodImage } from "@/lib/sample-images";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadHiddenDishes } from "@/lib/server/dish-moderation";
import { loadPeople } from "../admin-data";
import {
  AdminPage,
  EmptyState,
  FilterSelect,
  SearchField,
  shortDay,
  Table,
  TabLinks,
} from "../admin-ui";
import { type AdminDish, DISH_COLUMNS, dishBadge } from "./data";

export const dynamic = "force-dynamic";

const TABS = {
  live: "Live",
  hidden: "Hidden by admins",
  drafts: "Vendor drafts",
} as const;
type Tab = keyof typeof TABS;

export default async function AdminCataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; vendor?: string; category?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.tab && params.tab in TABS ? (params.tab as Tab) : "live";
  const query = (params.q ?? "").trim().toLowerCase();

  const client = adminClient();
  const { data, error } = await client
    .from("menus")
    .select(DISH_COLUMNS)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load dishes: ${error.message}`);
  const dishes = (data ?? []) as unknown as AdminDish[];

  const [hidden, people] = await Promise.all([
    loadHiddenDishes(client, dishes.map((dish) => dish.id)),
    loadPeople(dishes.map((dish) => dish.vendor_id)),
  ]);

  const groups: Record<Tab, AdminDish[]> = {
    live: dishes.filter((dish) => dish.status === "published"),
    hidden: dishes.filter((dish) => dish.status !== "published" && hidden.has(dish.id)),
    drafts: dishes.filter((dish) => dish.status !== "published" && !hidden.has(dish.id)),
  };

  const vendorIds = [...new Set(dishes.map((dish) => dish.vendor_id).filter(Boolean))] as string[];
  const vendor = params.vendor && vendorIds.includes(params.vendor) ? params.vendor : "";
  const categories = [...new Set(dishes.map((dish) => dish.category).filter(Boolean))].sort() as string[];
  const category = params.category && categories.includes(params.category) ? params.category : "";

  const shown = groups[tab]
    .filter((dish) => !vendor || dish.vendor_id === vendor)
    .filter((dish) => !category || dish.category === category)
    .filter(
      (dish) =>
        !query ||
        [dish.title, dish.description, people.get(dish.vendor_id ?? "")?.name].some((value) =>
          value?.toLowerCase().includes(query),
        ),
    );
  const filtered = Boolean(query || vendor || category);
  const tabHref = (key: Tab) => (key === "live" ? "/admin/catalogue" : `/admin/catalogue?tab=${key}`);

  return (
    <AdminPage
      title="Catalogue"
      meta={
        <TabLinks
          label="Dish lists"
          tabs={(Object.keys(TABS) as Tab[]).map((key) => ({
            href: tabHref(key),
            label: `${TABS[key]} · ${groups[key].length}`,
            current: key === tab,
          }))}
        />
      }
    >
      <p className="type-body-s text-fg-secondary">
        Vendors publish dishes themselves. Hide one that breaks the rules,
        such as a wrong allergen answer or a misleading photo; the vendor sees
        your reason and can fix it and publish again.
      </p>

      <form className="flex flex-wrap items-center gap-2" action="/admin/catalogue">
        {tab !== "live" && <input type="hidden" name="tab" value={tab} />}
        <SearchField label="Search dishes" placeholder="Dish or kitchen" defaultValue={params.q} />
        <FilterSelect
          name="vendor"
          label="Kitchen"
          value={vendor}
          options={[
            { value: "", label: "Any" },
            ...vendorIds
              .map((id) => ({ value: id, label: people.get(id)?.name ?? "Unknown kitchen" }))
              .sort((a, b) => a.label.localeCompare(b.label)),
          ]}
        />
        <FilterSelect
          name="category"
          label="Category"
          value={category}
          options={[{ value: "", label: "Any" }, ...categories.map((value) => ({ value, label: value }))]}
        />
        <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
          Apply
        </button>
        {filtered && (
          <Link href={tabHref(tab)} className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline">
            Clear
          </Link>
        )}
      </form>

      <Table
        label={TABS[tab]}
        head={["Dish", "Kitchen", "Category", "Price / serving", "Minimum", "Allergens", "Status"]}
        empty={
          shown.length === 0 ? (
            filtered ? (
              <EmptyState title="No dishes match">Try another search or clear the filters.</EmptyState>
            ) : tab === "hidden" ? (
              <EmptyState title="No hidden dishes">Dishes you hide appear here until the vendor publishes them again.</EmptyState>
            ) : tab === "drafts" ? (
              <EmptyState title="No drafts">Dishes vendors have saved but not published appear here.</EmptyState>
            ) : (
              <EmptyState title="No live dishes yet" />
            )
          ) : undefined
        }
      >
        {shown.map((dish) => (
          <tr key={dish.id}>
            <td>
              <span className="flex items-center gap-3">
                {dish.image_url ? (
                  // biome-ignore lint/performance/noImgElement: vendor photos come from storage at any size
                  <img src={dish.image_url} alt="" className="size-10 shrink-0 rounded-control object-cover" />
                ) : (
                  <SampleImage
                    src={sampleFoodImage(dish.title, dish.category)}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 shrink-0 rounded-control object-cover"
                  />
                )}
                <Link
                  href={`/admin/catalogue/${dish.id}`}
                  className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                >
                  {dish.title || "Untitled dish"}
                </Link>
              </span>
            </td>
            <td className="type-body-s">{people.get(dish.vendor_id ?? "")?.name ?? "Unknown kitchen"}</td>
            <td className="type-body-s">{dish.category ?? "—"}</td>
            <td className="type-body-s whitespace-nowrap">
              {dish.price_per_serving != null ? money(Number(dish.price_per_serving)) : "—"}
            </td>
            <td className="type-body-s whitespace-nowrap">
              {dish.min_order_quantity ? `${dish.min_order_quantity} servings` : "—"}
            </td>
            <td className="type-body-s max-w-[220px]">
              {dish.allergens?.trim() ? dish.allergens : <span className="text-warning">Not stated</span>}
            </td>
            <td>
              <StatusBadge {...dishBadge(dish, hidden.get(dish.id))} />
              {tab === "hidden" && (
                <span className="type-caption block text-fg-secondary">
                  {shortDay(hidden.get(dish.id)?.at)}
                </span>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </AdminPage>
  );
}
