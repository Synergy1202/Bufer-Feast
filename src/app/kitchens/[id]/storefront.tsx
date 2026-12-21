"use client";

import { cn } from "cn";
import {
  ChefHat,
  ChevronLeft,
  Clock,
  type LucideIcon,
  Plus,
  Trash2,
  TriangleAlert,
  Truck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { SampleImage } from "@/components/ds/sample-image";
import { KitchenCover } from "@/components/kitchen-cover";
import type { KitchenCoverImage } from "@/lib/kitchen-covers";
import { sampleFoodImage } from "@/lib/sample-images";
import { QuantityStepper } from "@/components/ds/quantity-stepper";
import { type CartItem, useCart } from "@/context/cart-context";
import { readDeliveryLocation } from "@/lib/delivery-location";
import {
  type DeliveryPlan,
  deliveryPlanQuery,
  shortDate,
} from "@/lib/delivery-plan";
import {
  cutoffTime,
  isPastCutoff,
  lagosClock,
  maximumServings,
  minimumServings,
  naira,
  servingsLabel as servings,
  suggestedServings,
} from "@/lib/menu-rules";
import type { KitchenDistance } from "@/lib/server/kitchen-distance";
import { stickyActionBarRef } from "@/lib/sticky-action-bar";
import { kitchenDistancesFor } from "../actions";

export type StorefrontVendor = {
  id: string;
  display_name: string | null;
  vendor_type: string | null;
  location: string | null;
  is_open: boolean | null;
  opening_hours: string | null;
  /** Logo, or else first published dish photo. */
  cover?: KitchenCoverImage | null;
};

export type StorefrontMenu = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  base_servings: number | null;
  price_per_serving: number;
  image_url: string | null;
  allergens: string | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
};

const OTHER_CATEGORY = "More from this kitchen";

function InfoPill({
  icon: Icon,
  tone = "neutral",
  children,
}: {
  icon: LucideIcon;
  tone?: "neutral" | "warning";
  children: string;
}) {
  return (
    <li
      className={cn(
        "type-body-s-strong flex items-center gap-1.5 rounded-full px-2.5 py-1.5",
        tone === "warning"
          ? "bg-warning-subtle text-warning"
          : "bg-sunken text-fg-secondary",
      )}
    >
      <Icon size={14} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      {children}
    </li>
  );
}

export function Storefront({
  vendor,
  menus,
  loadFailed,
  plan,
  hasPlan,
}: {
  vendor: StorefrontVendor | null;
  menus: StorefrontMenu[];
  loadFailed: boolean;
  plan: DeliveryPlan;
  hasPlan: boolean;
}) {
  const { items, addToCart, updateQuantity, removeItem } = useCart();
  const [distance, setDistance] = useState<KitchenDistance | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [clock, setClock] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    setClock(lagosClock());
    const timer = window.setInterval(() => setClock(lagosClock()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!vendor) return;
    const saved = readDeliveryLocation();
    if (!saved) return;
    let cancelled = false;
    kitchenDistancesFor(saved.latitude, saved.longitude).then((rows) => {
      if (cancelled) return;
      setDistance(rows?.find((row) => row.vendorId === vendor.id) ?? null);
      setArea(saved.address.split(",")[0]?.trim() || saved.address);
    });
    return () => {
      cancelled = true;
    };
  }, [vendor]);

  const sections = useMemo(() => {
    const groups = new Map<string, StorefrontMenu[]>();
    for (const menu of menus) {
      const key = menu.category?.trim() || OTHER_CATEGORY;
      groups.set(key, [...(groups.get(key) ?? []), menu]);
    }
    return [...groups.entries()].sort(([a], [b]) =>
      a === OTHER_CATEGORY ? 1 : b === OTHER_CATEGORY ? -1 : a.localeCompare(b),
    );
  }, [menus]);

  const backHref = hasPlan
    ? `/kitchens?${deliveryPlanQuery(plan)}`
    : "/kitchens";

  if (!vendor) {
    return (
      <div className="bg-canvas text-fg">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-6 md:px-6 md:py-10">
          <BackLink href={backHref} />
          <Alert
            tone="danger"
            title="We couldn't load this kitchen"
            role="alert"
          >
            Please refresh the page or try again in a few minutes.
          </Alert>
        </div>
      </div>
    );
  }

  const name = vendor.display_name?.trim() || "Local kitchen";
  const isOpen = vendor.is_open !== false;
  const lines = items.filter((item) => item.vendor_id === vendor.id);
  const otherKitchenLines = items.length - lines.length;
  const subtotal = lines.reduce((sum, item) => sum + item.totalPrice, 0);
  const lineFor = (menuId: string) => lines.find((item) => item.id === menuId);

  function handleAdd(menu: StorefrontMenu) {
    if (!vendor || !isOpen) return;
    const headcount = suggestedServings(menu, hasPlan ? plan.guests : null);
    addToCart({
      id: menu.id,
      menu_id: menu.id,
      vendor_id: vendor.id,
      dishName: menu.title,
      vendorName: name,
      basePrice: menu.price_per_serving,
      headcount,
      baseServings: menu.base_servings ?? 1,
      totalPrice: menu.price_per_serving * headcount,
    });
    setAnnouncement(
      `Added ${menu.title}, ${servings(headcount)}, to your order.`,
    );
  }

  function handleRemove(line: CartItem) {
    removeItem(line.id);
    setAnnouncement(`Removed ${line.dishName} from your order.`);
  }

  const meta = [
    vendor.location,
    distance ? `${distance.distanceKm.toFixed(1)} km` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="bg-canvas text-fg">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div className="page-enter mx-auto flex max-w-[1200px] flex-col md:gap-6 md:px-6 md:py-6">
        <div className="px-4 pt-3 pb-2 md:p-0">
          <BackLink href={backHref} />
        </div>

        <KitchenCover
          cover={vendor.cover}
          label={name}
          className="h-[180px] rounded-none md:h-[240px] md:rounded-card"
        />

        <div className="grid gap-8 px-4 pt-4 pb-6 md:p-0 lg:grid-cols-[minmax(0,1fr)_368px]">
          <div className="flex min-w-0 flex-col gap-4 md:gap-5">
            <header className="flex flex-col gap-1.5">
              <h1 className="type-heading-l text-fg md:type-display-l">
                {name}
              </h1>
              {meta && <p className="type-body-s text-fg-secondary">{meta}</p>}
            </header>

            {(distance || vendor.opening_hours) && (
              <ul aria-label="Kitchen details" className="flex flex-wrap gap-2">
                {distance && area && (
                  <InfoPill
                    icon={distance.delivers ? Truck : TriangleAlert}
                    tone={distance.delivers ? "neutral" : "warning"}
                  >
                    {distance.delivers
                      ? `Delivers to ${area}`
                      : `Doesn't deliver to ${area}`}
                  </InfoPill>
                )}
                {vendor.opening_hours && (
                  <InfoPill icon={Clock}>{vendor.opening_hours}</InfoPill>
                )}
              </ul>
            )}

            {menus.length > 0 && (
              <Link
                href={`/kitchens/${vendor.id}/plan?${deliveryPlanQuery(plan)}`}
                className={buttonClasses({
                  variant: "secondary",
                  size: "m",
                  className: "self-start",
                })}
              >
                <Users
                  size={16}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden
                />
                Plan for {plan.guests} {plan.guests === 1 ? "guest" : "guests"}
              </Link>
            )}

            {!isOpen && (
              <Alert tone="warning" title="Not taking orders right now">
                You can look through the menu, but dishes can't be added until
                the kitchen opens again.
              </Alert>
            )}
            {loadFailed && (
              <Alert
                tone="danger"
                title="We couldn't load the menu"
                role="alert"
              >
                Please refresh the page or try again in a few minutes.
              </Alert>
            )}

            {!loadFailed && menus.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface px-4 py-10 text-center">
                <ChefHat
                  size={28}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden
                  className="text-fg-secondary"
                />
                <h2 className="type-heading-s text-fg">No dishes yet</h2>
                <p className="type-body-s text-fg-secondary">
                  This kitchen hasn't published its menu.
                </p>
              </div>
            ) : (
              sections.map(([category, categoryMenus]) => (
                <section
                  key={category}
                  aria-label={category}
                  className="flex flex-col gap-3"
                >
                  <h2 className="type-heading-s text-fg">{category}</h2>
                  <ul className="grid gap-4 xl:grid-cols-2">
                    {categoryMenus.map((menu) => (
                      <li key={menu.id}>
                        <MenuItemCard
                          menu={menu}
                          href={`/menus/${menu.id}${hasPlan ? `?${deliveryPlanQuery(plan)}` : ""}`}
                          line={lineFor(menu.id)}
                          canOrder={isOpen}
                          clock={clock}
                          onAdd={() => handleAdd(menu)}
                          onChange={(count) => updateQuantity(menu.id, count)}
                          onRemove={(line) => handleRemove(line)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-6">
              <OrderPanel
                vendorId={vendor.id}
                lines={lines}
                subtotal={subtotal}
                otherKitchenLines={otherKitchenLines}
                plan={plan}
                hasPlan={hasPlan}
              />
            </div>
          </aside>
        </div>

        {lines.length > 0 && (
          <div
            ref={stickyActionBarRef}
            className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:hidden"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="type-body-s text-fg-secondary">
                {lines.length} {lines.length === 1 ? "dish" : "dishes"}
              </span>
              <span className="type-numeric-m text-fg">
                {naira.format(subtotal)}
              </span>
            </div>
            <Link
              href={`/checkout?vendor=${encodeURIComponent(vendor.id)}`}
              className={buttonClasses({ className: "shrink-0" })}
            >
              Continue to checkout
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 rounded-control pr-2 text-fg-secondary hover:text-fg"
    >
      <ChevronLeft size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      All vendors
    </Link>
  );
}

function MenuItemCard({
  menu,
  href,
  line,
  canOrder,
  clock,
  onAdd,
  onChange,
  onRemove,
}: {
  menu: StorefrontMenu;
  href: string;
  line: CartItem | undefined;
  canOrder: boolean;
  clock: string | null;
  onAdd: () => void;
  onChange: (count: number) => void;
  onRemove: (line: CartItem) => void;
}) {
  const min = minimumServings(menu);
  const max = maximumServings(menu);
  const cutoff = cutoffTime(menu);
  const pastCutoff = isPastCutoff(menu, clock);
  const orderable = canOrder && !pastCutoff;

  const rules = [
    `Min ${servings(min)}`,
    menu.max_supply_limit ? `up to ${menu.max_supply_limit}` : null,
    cutoff && !pastCutoff ? `order by ${cutoff} today` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="flex h-full flex-col gap-3 rounded-panel border border-line bg-surface p-3">
      <div className="flex gap-3">
        <Link href={href} tabIndex={-1} aria-hidden className="shrink-0">
          {menu.image_url ? (
            // biome-ignore lint/performance/noImgElement: vendor photos come from Supabase storage, which next/image isn't configured for.
            <img
              src={menu.image_url}
              alt=""
              loading="lazy"
              className="size-[88px] shrink-0 rounded-card object-cover md:size-24"
            />
          ) : (
            <SampleImage
              src={sampleFoodImage(menu.title, menu.category)}
              alt={`Sample photo for ${menu.title}`}
              width={240}
              height={240}
              className="size-[88px] shrink-0 rounded-card object-cover md:size-24"
            />
          )}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="type-body-m-strong text-fg">
            <Link
              href={href}
              className="focus-ring rounded-sm underline-offset-2 hover:underline"
            >
              {menu.title}
            </Link>
          </h3>
          <p className="type-body-s-strong text-fg">
            {naira.format(menu.price_per_serving)} per serving
          </p>
          <p className="type-body-s text-fg-secondary">{rules}</p>
          {menu.description && (
            <p className="type-body-s line-clamp-2 text-fg-secondary">
              {menu.description}
            </p>
          )}
          <p className="type-caption text-fg-tertiary">
            {menu.allergens?.trim()
              ? `Contains: ${menu.allergens.trim()}`
              : "No allergens declared"}
          </p>
          {pastCutoff && (
            <p className="type-body-s-strong mt-1 flex items-center gap-1.5 text-warning">
              <Clock
                size={16}
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden
              />
              Ordering closed for today ({cutoff} cut-off)
            </p>
          )}
        </div>
        {!line && (
          <button
            type="button"
            onClick={onAdd}
            disabled={!orderable}
            aria-label={`Add ${menu.title}`}
            className="focus-ring flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-fg-action hover:bg-quiet disabled:cursor-not-allowed disabled:border-line disabled:text-line-strong disabled:hover:bg-surface"
          >
            <Plus size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          </button>
        )}
      </div>

      {line && (
        <div className="flex items-center justify-between gap-3 border-line border-t pt-3">
          <QuantityStepper
            label={`servings of ${menu.title}`}
            value={line.headcount}
            unit="servings"
            min={min}
            max={max}
            onChange={onChange}
          />
          <div className="flex items-center gap-1">
            <span className="type-numeric-m text-fg">
              {naira.format(line.totalPrice)}
            </span>
            <button
              type="button"
              onClick={() => onRemove(line)}
              aria-label={`Remove ${menu.title}`}
              className="focus-ring flex size-11 items-center justify-center rounded-full text-fg-secondary hover:bg-quiet hover:text-danger"
            >
              <Trash2
                size={20}
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden
              />
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function OrderPanel({
  vendorId,
  lines,
  subtotal,
  otherKitchenLines,
  plan,
  hasPlan,
}: {
  vendorId: string;
  lines: CartItem[];
  subtotal: number;
  otherKitchenLines: number;
  plan: DeliveryPlan;
  hasPlan: boolean;
}) {
  const planLine = hasPlan
    ? [
        `${plan.guests} ${plan.guests === 1 ? "guest" : "guests"}`,
        plan.date ? shortDate(plan.date) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <section
      aria-labelledby="order-panel-heading"
      className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5"
    >
      <h2 id="order-panel-heading" className="type-heading-m text-fg">
        Your order
      </h2>
      {planLine && (
        <p className="type-body-s-strong flex items-center gap-1.5 text-fg">
          <Users size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          {planLine}
        </p>
      )}

      {lines.length === 0 ? (
        <p className="type-body-s border-line border-t pt-3 text-fg-secondary">
          Add dishes from the menu to start your order.
        </p>
      ) : (
        <>
          <ul>
            {lines.map((line) => (
              <li
                key={line.id}
                className="flex items-center justify-between gap-3 border-line border-t py-1.5"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="type-body-s-strong text-fg">
                    {line.dishName}
                  </span>
                  <span className="type-body-s text-fg-secondary">
                    {servings(line.headcount)}
                  </span>
                </span>
                <span className="type-body-s-strong shrink-0 text-fg">
                  {naira.format(line.totalPrice)}
                </span>
              </li>
            ))}
          </ul>
          <FeeList>
            <FeeRow label="Items subtotal" amount={naira.format(subtotal)} />
            <FeeRow
              type="muted"
              label="Delivery and service charge shown at checkout"
              amount=""
            />
          </FeeList>
          <Link
            href={`/checkout?vendor=${encodeURIComponent(vendorId)}`}
            className={buttonClasses({ className: "w-full" })}
          >
            Continue to checkout
          </Link>
        </>
      )}

      {otherKitchenLines > 0 && (
        <Link
          href="/basket"
          className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
        >
          Your basket also has {otherKitchenLines}{" "}
          {otherKitchenLines === 1 ? "dish" : "dishes"} from other kitchens
        </Link>
      )}
    </section>
  );
}
