import { createClient, publicSupabaseEnv } from "@/lib/demo/supabase";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { chipClasses } from "@/components/ds/chip";
import { KitchenCover } from "@/components/kitchen-cover";
import { type KitchenCoverImage, loadKitchenCovers } from "@/lib/kitchen-covers";
import { HomeDeliveryForm } from "./home-delivery-form";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  "Cooked meals",
  "Small chops",
  "Snacks & pastries",
  "Drinks",
  "Other edibles",
];

type Kitchen = {
  id: string;
  display_name: string | null;
  vendor_type: string | null;
  location: string | null;
  /** Logo, or else first published dish photo. */
  cover?: KitchenCoverImage | null;
};

function vendorTypeLabel(value: string | null) {
  if (!value) return null;
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function loadKitchens(): Promise<Kitchen[]> {
  const { url, key } = publicSupabaseEnv();
  if (!url || !key) return [];
  const supabase = createClient(url, key);
  const { data, error } = await supabase
    .from("public_vendor_profiles")
    .select("id, display_name, vendor_type, location")
    .order("display_name", { ascending: true })
    .limit(3);
  if (error) {
    console.error("Error fetching kitchens:", error.message);
    return [];
  }
  const kitchens: Kitchen[] = data ?? [];
  if (kitchens.length === 0) return kitchens;

  const covers = await loadKitchenCovers(
    supabase,
    kitchens.map((kitchen) => kitchen.id),
  );
  return kitchens.map((kitchen) => ({ ...kitchen, cover: covers.get(kitchen.id) ?? null }));
}

export default async function HomePage() {
  const kitchens = await loadKitchens();

  return (
    <div className="bg-canvas text-fg">
      <section className="page-enter mx-auto grid max-w-[1200px] gap-5 px-4 pt-6 pb-8 sm:gap-6 md:grid-cols-[1fr_minmax(0,460px)] md:items-center md:gap-16 md:px-6 md:py-16">
        <div className="mx-auto flex w-full max-w-[560px] flex-col gap-2 md:mx-0 md:gap-4">
          <h1 className="type-display-l text-fg md:type-display-xl">
            Bulk food for your office, home or event
          </h1>
          <p className="type-body-m text-fg-secondary md:type-body-l md:max-w-md">
            Tell us where, when and how many. We'll show you the kitchens that
            deliver to you.
          </p>
        </div>
        <HomeDeliveryForm />
      </section>

      <section
        aria-labelledby="categories-heading"
        className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 pb-8 md:px-6 md:pb-12"
      >
        <h2
          id="categories-heading"
          className="type-heading-s text-fg md:type-heading-l"
        >
          Browse by category
        </h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <Link key={category} href="/kitchens" className={chipClasses()}>
              {category}
            </Link>
          ))}
        </div>
      </section>

      {kitchens.length > 0 && (
        <section
          aria-labelledby="kitchens-heading"
          className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pb-12 md:px-6 md:pb-20"
        >
          <div className="flex items-end justify-between gap-4">
            <h2
              id="kitchens-heading"
              className="type-heading-s text-fg md:type-heading-l"
            >
              Kitchens on Bufer Feast
            </h2>
            <Link
              href="/kitchens"
              className="focus-ring type-body-s-strong inline-flex items-center gap-1 rounded-control text-fg-action hover:underline"
            >
              See all kitchens
              <ArrowRight
                size={16}
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden
              />
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kitchens.map((kitchen) => {
              const name = kitchen.display_name || "Local kitchen";
              const details = [
                kitchen.location,
                vendorTypeLabel(kitchen.vendor_type),
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={kitchen.id}>
                  <Link
                    href={`/kitchens/${kitchen.id}`}
                    className="focus-ring flex h-full flex-col overflow-hidden rounded-panel border border-line bg-surface transition-shadow hover:shadow-overlay"
                  >
                    <KitchenCover
                      cover={kitchen.cover}
                      label={name}
                      className="h-[132px] rounded-none sm:h-[150px] lg:h-[170px]"
                    />
                    <div className="flex flex-col gap-1 p-4">
                      <h3 className="type-heading-s text-fg">{name}</h3>
                      {details && (
                        <p className="type-body-s text-fg-secondary">
                          {details}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
