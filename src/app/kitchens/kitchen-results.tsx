"use client";

import { cn } from "cn";
import {
  Check,
  ChefHat,
  ChevronRight,
  Clock,
  type LucideIcon,
  MapPin,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { chipClasses } from "@/components/ds/chip";
import { KitchenCover } from "@/components/kitchen-cover";
import type { KitchenCoverImage } from "@/lib/kitchen-covers";
import type { PickedLocation } from "@/components/google-address-input";
import {
  type DeliveryLocation,
  readDeliveryLocation,
} from "@/lib/delivery-location";
import {
  type DeliveryPlan,
  deliveryPlanQuery,
  shortDate,
} from "@/lib/delivery-plan";
import type { KitchenDistance } from "@/lib/server/kitchen-distance";
import { kitchenDistancesFor } from "./actions";
import { areaName, DeliveryContext } from "./delivery-context";
import {
  activeFilterLabels,
  DEFAULT_FILTERS,
  FilterSheet,
  FilterSidebar,
  type Filters,
  priceBound,
} from "./kitchen-filters";

export type KitchenSummary = {
  id: string;
  name: string;
  vendorType: string | null;
  location: string | null;
  isOpen: boolean;
  /** Categories of the kitchen's published menus. */
  categories: string[];
  /** Lowest published price per serving, in naira. */
  fromPrice: number | null;
  /** Logo, or else first published dish photo; null for neither. */
  cover: KitchenCoverImage | null;
};

type Ranked = KitchenSummary & { distance: KitchenDistance | null };

type SortKey = "best" | "nearest" | "price" | "name";

const SORT_LABELS: Record<SortKey, string> = {
  best: "Best match",
  nearest: "Nearest",
  price: "Lowest price",
  name: "Name A–Z",
};

const ADDRESS_INPUT_ID = "results-address";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

function vendorTypeLabel(value: string | null) {
  if (!value) return null;
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatKm(km: number) {
  return km < 1 ? "Under 1 km" : `${km.toFixed(1)} km`;
}

function plural(count: number, word: string) {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

function compareNullable(a: number | null, b: number | null) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function bestMatchGroup(row: Ranked) {
  if (!row.isOpen) return 3;
  if (!row.distance) return 1;
  return row.distance.delivers ? 0 : 2;
}

function sortKitchens(rows: Ranked[], sort: SortKey) {
  const sorted = [...rows];
  switch (sort) {
    case "nearest":
      return sorted.sort((a, b) =>
        compareNullable(
          a.distance?.distanceKm ?? null,
          b.distance?.distanceKm ?? null,
        ),
      );
    case "price":
      return sorted.sort((a, b) => compareNullable(a.fromPrice, b.fromPrice));
    case "name":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    default:
      return sorted.sort(
        (a, b) =>
          bestMatchGroup(a) - bestMatchGroup(b) ||
          compareNullable(
            a.distance?.distanceKm ?? null,
            b.distance?.distanceKm ?? null,
          ),
      );
  }
}

export function KitchenResults({
  kitchens,
  loadFailed,
  plan,
}: {
  kitchens: KitchenSummary[];
  loadFailed: boolean;
  plan: DeliveryPlan;
}) {
  const router = useRouter();
  const [location, setLocation] = useState<DeliveryLocation | null>(null);
  const [distances, setDistances] = useState<Map<
    string,
    KitchenDistance
  > | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<SortKey>("best");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editRequest, setEditRequest] = useState(0);

  const lookUp = useCallback((next: DeliveryLocation) => {
    startTransition(async () => {
      const result = await kitchenDistancesFor(next.latitude, next.longitude);
      if (result === null) {
        setLookupFailed(true);
        setDistances(null);
        return;
      }
      setLookupFailed(false);
      setDistances(new Map(result.map((row) => [row.vendorId, row])));
    });
  }, []);

  useEffect(() => {
    const saved = readDeliveryLocation();
    if (saved) {
      setLocation(saved);
      lookUp(saved);
    }
  }, [lookUp]);

  function handleLocationPicked(picked: PickedLocation) {
    const next = {
      address: picked.address,
      latitude: picked.latitude,
      longitude: picked.longitude,
      placeId: picked.placeId,
    };
    setLocation(next);
    lookUp(next);
  }

  function handlePlanChange(next: DeliveryPlan) {
    router.replace(`/kitchens?${deliveryPlanQuery(next)}`, { scroll: false });
  }

  const canCheckDelivery = distances !== null;
  const area = location ? areaName(location.address) : null;

  const categories = useMemo(
    () =>
      [...new Set(kitchens.flatMap((kitchen) => kitchen.categories))].sort(),
    [kitchens],
  );

  const ranked = useMemo<Ranked[]>(
    () =>
      kitchens.map((kitchen) => ({
        ...kitchen,
        distance: distances?.get(kitchen.id) ?? null,
      })),
    [kitchens, distances],
  );

  const deliverCount = canCheckDelivery
    ? ranked.filter((row) => row.distance?.delivers).length
    : null;

  const results = useMemo(() => {
    const min = priceBound(filters.minPrice);
    const max = priceBound(filters.maxPrice);
    const matches = ranked.filter((row) => {
      if (
        filters.categories.length > 0 &&
        !filters.categories.some((category) =>
          row.categories.includes(category),
        )
      ) {
        return false;
      }
      if (filters.deliversOnly && canCheckDelivery && !row.distance?.delivers) {
        return false;
      }
      if (filters.openOnly && !row.isOpen) return false;
      if (min !== null && (row.fromPrice === null || row.fromPrice < min)) {
        return false;
      }
      if (max !== null && (row.fromPrice === null || row.fromPrice > max)) {
        return false;
      }
      return true;
    });
    return sortKitchens(matches, sort);
  }, [ranked, filters, sort, canCheckDelivery]);

  const filterLabels = activeFilterLabels(filters, canCheckDelivery);
  const otherFilterLabels = filterLabels.filter(
    (label) => label !== "Delivers to you",
  );
  const sortOptions = (Object.keys(SORT_LABELS) as SortKey[]).filter(
    (key) => key !== "nearest" || canCheckDelivery,
  );

  const outOfZone =
    kitchens.length > 0 &&
    deliverCount === 0 &&
    filters.deliversOnly &&
    !pending;

  const heading =
    results.length === 0
      ? "No matching vendors"
      : filters.deliversOnly && canCheckDelivery && area
        ? `${plural(results.length, "vendor")} ${results.length === 1 ? "delivers" : "deliver"} to ${area}`
        : `${plural(results.length, "vendor")} on Bufer Feast`;

  const planSummary = [
    `For ${plural(plan.guests, "guest")}`,
    plan.date ? `on ${shortDate(plan.date)}` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const sortControl = (size: "touch" | "compact") => (
    <label
      className={chipClasses({
        size,
        className:
          "relative cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink has-[:focus-visible]:outline-offset-2",
      })}
    >
      <span>Sort:</span>
      <select
        value={sort}
        onChange={(event) => setSort(event.target.value as SortKey)}
        className="cursor-pointer appearance-none bg-transparent font-semibold outline-none"
      >
        {sortOptions.map((key) => (
          <option key={key} value={key}>
            {SORT_LABELS[key]}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="bg-canvas text-fg">
      <h1 className="sr-only">Find vendors</h1>
      <DeliveryContext
        key={deliveryPlanQuery(plan)}
        plan={plan}
        address={location?.address ?? null}
        addressInputId={ADDRESS_INPUT_ID}
        editRequest={editRequest}
        onLocationPicked={handleLocationPicked}
        onPlanChange={handlePlanChange}
      />

      <div className="page-enter mx-auto grid max-w-[1200px] gap-8 px-4 py-4 md:px-6 md:py-8 lg:grid-cols-[272px_minmax(0,1fr)]">
        <aside className={kitchens.length > 0 ? "hidden lg:block" : "hidden"}>
          <FilterSidebar
            filters={filters}
            onChange={setFilters}
            categories={categories}
            canCheckDelivery={canCheckDelivery}
          />
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5 md:gap-5">
          {kitchens.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  aria-haspopup="dialog"
                  className={chipClasses({ selected: filterLabels.length > 0 })}
                >
                  <SlidersHorizontal
                    size={16}
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden
                  />
                  {filterLabels.length > 0
                    ? `Filters · ${filterLabels.length}`
                    : "Filters"}
                </button>
                {sortControl("touch")}
              </div>

              <div className="flex items-start gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h2
                    className="type-body-s-strong text-fg-secondary md:type-heading-m md:text-fg"
                    aria-live="polite"
                  >
                    {pending ? "Checking who delivers to you…" : heading}
                  </h2>
                  <p className="type-body-s text-fg-secondary">
                    {location
                      ? planSummary
                      : `${planSummary}. Add your delivery address to see who delivers to you.`}
                  </p>
                </div>
                <div className="hidden shrink-0 lg:block">
                  {sortControl("compact")}
                </div>
              </div>

              {lookupFailed && (
                <Alert tone="warning" title="We couldn't check delivery areas">
                  All vendors are listed below. Try your address again in a
                  minute.
                </Alert>
              )}
            </>
          )}

          {loadFailed ? (
            <Alert tone="danger" title="We couldn't load vendors" role="alert">
              Please refresh the page or try again in a few minutes.
            </Alert>
          ) : kitchens.length === 0 ? (
            <EmptyState
              icon={ChefHat}
              title="No vendors yet"
              body="Kitchens are joining Bufer Feast. Check back soon."
            />
          ) : outOfZone && area ? (
            <OutOfZone
              area={area}
              onChangeAddress={() => setEditRequest((count) => count + 1)}
              onShowAll={() => setFilters({ ...filters, deliversOnly: false })}
            />
          ) : results.length === 0 ? (
            <NoMatches
              filterLabels={otherFilterLabels}
              onClearFilters={() =>
                setFilters({
                  ...DEFAULT_FILTERS,
                  deliversOnly: filters.deliversOnly,
                })
              }
              onChangeDetails={() => setEditRequest((count) => count + 1)}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 xl:grid-cols-3">
              {results.map((kitchen) => (
                <li key={kitchen.id}>
                  <KitchenCard
                    kitchen={kitchen}
                    planQuery={deliveryPlanQuery(plan)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        resultCount={results.length}
        filters={filters}
        onChange={setFilters}
        categories={categories}
        canCheckDelivery={canCheckDelivery}
      />
    </div>
  );
}

function StatusLine({
  icon: Icon,
  tone,
  children,
}: {
  icon: LucideIcon;
  tone: "success" | "warning" | "neutral";
  children: string;
}) {
  return (
    <p
      className={cn(
        "type-body-s-strong flex items-center gap-1.5",
        tone === "success" && "text-success",
        tone === "warning" && "text-warning",
        tone === "neutral" && "text-fg-secondary",
      )}
    >
      <Icon
        size={16}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className="shrink-0"
      />
      {children}
    </p>
  );
}

function KitchenCard({
  kitchen,
  planQuery,
}: {
  kitchen: Ranked;
  planQuery: string;
}) {
  const details = [
    kitchen.location,
    kitchen.distance ? formatKm(kitchen.distance.distanceKm) : null,
    kitchen.categories.length > 0
      ? kitchen.categories.slice(0, 3).join(", ")
      : vendorTypeLabel(kitchen.vendorType),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/kitchens/${kitchen.id}?${planQuery}`}
      className="focus-ring flex h-full flex-col overflow-hidden rounded-panel border border-line bg-surface transition-shadow hover:shadow-overlay"
    >
      <KitchenCover
        cover={kitchen.cover}
        label={kitchen.categories[0] ?? kitchen.name}
        name={kitchen.name}
        className="h-32 rounded-none md:h-[170px]"
      />
      <div className="flex flex-col gap-1.5 p-4">
        <h3 className="type-heading-s text-fg">{kitchen.name}</h3>
        {details && <p className="type-body-s text-fg-secondary">{details}</p>}
        {!kitchen.isOpen ? (
          <StatusLine icon={Clock} tone="neutral">
            Not taking orders right now
          </StatusLine>
        ) : kitchen.distance?.delivers ? (
          <StatusLine icon={Check} tone="success">
            Delivers to your address
          </StatusLine>
        ) : kitchen.distance ? (
          <StatusLine icon={TriangleAlert} tone="warning">
            Doesn't deliver to your address
          </StatusLine>
        ) : null}
        {kitchen.fromPrice !== null && (
          <p className="type-body-s text-fg-secondary">
            From {naira.format(kitchen.fromPrice)} per serving
          </p>
        )}
      </div>
    </Link>
  );
}

function EmptyState({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-2 py-8 text-center md:py-12">
      <span className="flex size-12 items-center justify-center rounded-full border border-line-strong bg-surface text-fg-secondary">
        <Icon size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      </span>
      <h3 className="type-heading-m max-w-md text-fg">{title}</h3>
      <p className="type-body-m max-w-md text-fg-secondary">{body}</p>
      {children}
    </div>
  );
}

function ActionRow({
  icon: Icon,
  title,
  detail,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex w-full items-center gap-3 rounded-card border border-line-strong bg-surface p-4 text-left hover:bg-quiet"
    >
      <Icon
        size={22}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className="shrink-0 text-fg-action"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-body-m-strong text-fg">{title}</span>
        <span className="type-body-s text-fg-secondary">{detail}</span>
      </span>
      <ChevronRight
        size={20}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className="shrink-0 text-fg-secondary"
      />
    </button>
  );
}

function NoMatches({
  filterLabels,
  onClearFilters,
  onChangeDetails,
}: {
  filterLabels: string[];
  onClearFilters: () => void;
  onChangeDetails: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <EmptyState
        icon={SlidersHorizontal}
        title="No vendor matches these filters"
        body="Try one of these:"
      />
      <div className="mx-auto flex w-full max-w-lg flex-col gap-3">
        {filterLabels.length > 0 && (
          <ActionRow
            icon={SlidersHorizontal}
            title={`Clear ${plural(filterLabels.length, "filter")}`}
            detail={filterLabels.join(", ")}
            onClick={onClearFilters}
          />
        )}
        <ActionRow
          icon={MapPin}
          title="Change delivery details"
          detail="Try another address, date or guest count"
          onClick={onChangeDetails}
        />
      </div>
    </div>
  );
}

function OutOfZone({
  area,
  onChangeAddress,
  onShowAll,
}: {
  area: string;
  onChangeAddress: () => void;
  onShowAll: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-4 md:p-6">
        <MapPin
          size={28}
          strokeWidth={2}
          absoluteStrokeWidth
          aria-hidden
          className="text-warning"
        />
        <h3 className="type-heading-l text-fg">
          We're not delivering to {area} yet
        </h3>
        <p className="type-body-m text-fg-secondary">
          None of our vendors deliver to this address. We're adding areas as
          more vendors join.
        </p>
      </div>
      <Button onClick={onChangeAddress}>Use a different address</Button>
      <Button variant="secondary" onClick={onShowAll}>
        See all vendors anyway
      </Button>
    </div>
  );
}
