"use client";

import { cn } from "cn";
import {
  Check,
  ChevronLeft,
  Clock,
  Info,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { QuantityStepper } from "@/components/ds/quantity-stepper";
import { SampleImage } from "@/components/ds/sample-image";
import type { PickedLocation } from "@/components/google-address-input";
import { useCart } from "@/context/cart-context";
import { readDeliveryLocation } from "@/lib/delivery-location";
import { type DeliveryPlan, deliveryPlanQuery } from "@/lib/delivery-plan";
import { sampleFoodImage } from "@/lib/sample-images";
import {
  isPastCutoff,
  lagosClock,
  maximumServings,
  minimumServings,
  naira,
  servingsLabel,
  suggestedServings,
} from "@/lib/menu-rules";
import { lagosDateTime, takingOrdersNow } from "@/lib/kitchen-schedule";
import { stickyActionBarRef } from "@/lib/sticky-action-bar";
import { DeliveryContext } from "../../delivery-context";
import type { StorefrontMenu, StorefrontVendor } from "../storefront";

const ADDRESS_INPUT_ID = "plan-delivery-address";

/** "auto" follows the guest count; a number is the customer's own choice. */
type Amount = "auto" | number;

function guestsLabel(count: number) {
  return `${count} ${count === 1 ? "guest" : "guests"}`;
}

export function PlanBuilder({
  kitchenId,
  vendor,
  menus,
  loadFailed,
  plan,
}: {
  kitchenId: string;
  vendor: StorefrontVendor | null;
  menus: StorefrontMenu[];
  loadFailed: boolean;
  plan: DeliveryPlan;
}) {
  const router = useRouter();
  const { items, ready, addToCart, removeItem } = useCart();
  const [address, setAddress] = useState<string | null>(null);
  const [clock, setClock] = useState<string | null>(null);
  const [picked, setPicked] = useState<Map<string, Amount> | null>(null);

  const guests = plan.guests;
  const planQuery = deliveryPlanQuery(plan);

  useEffect(() => {
    setAddress(readDeliveryLocation()?.address ?? null);
    setClock(lagosClock());
    const timer = window.setInterval(() => setClock(lagosClock()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Start from what is already in the order for this kitchen.
  useEffect(() => {
    if (!ready || picked !== null) return;
    const start = new Map<string, Amount>();
    for (const line of items) {
      if (line.vendor_id !== kitchenId) continue;
      const menu = menus.find((item) => item.id === line.menu_id);
      if (!menu) continue;
      start.set(
        menu.id,
        line.headcount === suggestedServings(menu, guests)
          ? "auto"
          : line.headcount,
      );
    }
    setPicked(start);
  }, [ready, picked, items, kitchenId, menus, guests]);

  const kitchenHref = `/kitchens/${kitchenId}?${planQuery}`;

  if (!vendor) {
    return (
      <div className="bg-canvas text-fg">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-6 md:px-6 md:py-10">
          <BackLink href={kitchenHref} label="Back to kitchen" />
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
  const isOpen = vendor.is_open !== false && (!clock || takingOrdersNow(vendor.is_open, vendor.opening_hours));
  const cutoffClock = plan.date && clock && plan.date > lagosDateTime().date ? null : clock;
  const checkoutHref = plan.date ? `/checkout?vendor=${encodeURIComponent(vendor.id)}&date=${encodeURIComponent(plan.date)}` : "/basket";
  const selection = picked ?? new Map<string, Amount>();

  const countFor = (menu: StorefrontMenu) => {
    const amount = selection.get(menu.id);
    return amount === undefined || amount === "auto"
      ? suggestedServings(menu, guests)
      : amount;
  };

  // Dishes past today's cut-off can't be ordered, so they're left out of the
  // plan and left alone in the order (checkout explains why it can't take them).
  const orderable = (menu: StorefrontMenu) =>
    isOpen && !isPastCutoff(menu, cutoffClock);

  const chosen = menus.filter(
    (menu) => selection.has(menu.id) && orderable(menu),
  );
  const subtotal = chosen.reduce(
    (sum, menu) => sum + menu.price_per_serving * countFor(menu),
    0,
  );

  const existingLines = items.filter(
    (line) =>
      line.vendor_id === kitchenId &&
      menus.some((menu) => menu.id === line.menu_id && orderable(menu)),
  );
  const unchanged =
    existingLines.length === chosen.length &&
    chosen.every(
      (menu) =>
        existingLines.find((line) => line.menu_id === menu.id)?.headcount ===
        countFor(menu),
    );

  function setAmount(menuId: string, amount: Amount | null) {
    setPicked((current) => {
      const next = new Map(current ?? []);
      if (amount === null) next.delete(menuId);
      else next.set(menuId, amount);
      return next;
    });
  }

  function handleSave() {
    if (!vendor) return;
    for (const line of existingLines) {
      if (!chosen.some((menu) => menu.id === line.menu_id)) {
        removeItem(line.id);
      }
    }
    for (const menu of chosen) {
      const count = countFor(menu);
      addToCart({
        id: menu.id,
        menu_id: menu.id,
        vendor_id: vendor.id,
        dishName: menu.title,
        vendorName: name,
        basePrice: menu.price_per_serving,
        headcount: count,
        baseServings: menu.base_servings ?? 1,
        totalPrice: menu.price_per_serving * count,
      });
    }
    router.push(chosen.length ? checkoutHref : "/basket");
  }

  function handlePlanChange(next: DeliveryPlan) {
    router.replace(`/kitchens/${kitchenId}/plan?${deliveryPlanQuery(next)}`, {
      scroll: false,
    });
  }

  function handleLocationPicked(location: PickedLocation) {
    setAddress(location.address);
  }

  const dishWord = chosen.length === 1 ? "dish" : "dishes";
  const actionLabel =
    chosen.length === 0
      ? existingLines.length > 0
        ? "Remove this kitchen's dishes"
        : "Pick a dish to start"
      : existingLines.length > 0
        ? `Update order · ${naira.format(subtotal)}`
        : `Add ${chosen.length} ${dishWord} to order · ${naira.format(subtotal)}`;
  const canSave =
    ready && isOpen && (chosen.length > 0 || existingLines.length > 0);

  const action =
    unchanged && chosen.length > 0 ? (
      <Link href={checkoutHref} className={buttonClasses({ className: "w-full" })}>
        Continue · {naira.format(subtotal)}
      </Link>
    ) : (
      <Button className="w-full" onClick={handleSave} disabled={!canSave}>
        {actionLabel}
      </Button>
    );

  return (
    <div className="bg-canvas text-fg">
      <DeliveryContext
        key={planQuery}
        plan={plan}
        address={address}
        addressInputId={ADDRESS_INPUT_ID}
        editRequest={0}
        onLocationPicked={handleLocationPicked}
        onPlanChange={handlePlanChange}
        submitLabel="Update plan"
      />

      <div className="mx-auto max-w-[1200px] px-4 py-4 md:px-6 md:py-6">
        <BackLink href={kitchenHref} label={name} />

        <div className="mt-2 grid gap-6 lg:grid-cols-[minmax(0,1fr)_368px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-3.5">
            <header className="flex flex-col gap-1">
              <h1 className="type-heading-l text-fg md:type-display-l">
                Plan for {guestsLabel(guests)}
              </h1>
              <p className="type-body-s text-fg-secondary">
                Dishes from {name}
              </p>
            </header>

            <div className="flex flex-col gap-1 rounded-card bg-action-subtle p-3.5">
              <p className="type-body-m-strong text-fg">
                One serving per guest
              </p>
              <p className="type-body-s text-fg-secondary">
                Each dish you add starts at one serving for each of your{" "}
                {guestsLabel(guests)}, within the kitchen's limits. Change any
                amount; your changes stay if you edit the guest count.
              </p>
            </div>

            {!isOpen && (
              <Alert tone="warning" title="Not taking orders right now">
                You can plan with this menu, but dishes can't be added until the
                kitchen opens again.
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
            {!loadFailed && menus.length === 0 && (
              <Alert tone="info" title="No dishes yet">
                This kitchen hasn't published any dishes.
              </Alert>
            )}

            <ul className="flex flex-col gap-3.5">
              {menus.map((menu) => (
                <li key={menu.id}>
                  <PlanRow
                    menu={menu}
                    guests={guests}
                    amount={selection.get(menu.id) ?? null}
                    count={countFor(menu)}
                    dishHref={`/menus/${menu.id}?${planQuery}`}
                    canOrder={isOpen}
                    pastCutoff={isPastCutoff(menu, cutoffClock)}
                    onChange={(amount) => setAmount(menu.id, amount)}
                  />
                </li>
              ))}
            </ul>
          </div>

          <aside className="flex flex-col gap-3 lg:sticky lg:top-6 lg:self-start">
            <div className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-4">
              <FeeList>
                <FeeRow
                  label={`Items subtotal${chosen.length ? ` · ${chosen.length} ${dishWord}` : ""}`}
                  amount={naira.format(subtotal)}
                />
                {subtotal > 0 && (
                  <FeeRow
                    type="muted"
                    label="Per guest (approx.)"
                    amount={naira.format(Math.round(subtotal / guests))}
                  />
                )}
              </FeeList>
              <p className="type-caption text-fg-tertiary">
                Delivery and service charge shown at checkout.
              </p>
              <div className="hidden lg:block">{action}</div>
            </div>
          </aside>
        </div>
      </div>

      <div
        ref={stickyActionBarRef}
        className="fixed inset-x-0 bottom-0 z-40 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:hidden"
      >
        {action}
      </div>
    </div>
  );
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 rounded-control pr-2 text-fg-secondary hover:text-fg"
    >
      <ChevronLeft size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      {label}
    </Link>
  );
}

const rowIcon = {
  size: 16,
  strokeWidth: 2,
  absoluteStrokeWidth: true,
} as const;

function PlanRow({
  menu,
  guests,
  amount,
  count,
  dishHref,
  canOrder,
  pastCutoff,
  onChange,
}: {
  menu: StorefrontMenu;
  guests: number;
  amount: Amount | null;
  count: number;
  dishHref: string;
  canOrder: boolean;
  pastCutoff: boolean;
  onChange: (amount: Amount | null) => void;
}) {
  const min = minimumServings(menu);
  const max = maximumServings(menu);
  const suggested = suggestedServings(menu, guests);
  const selected = amount !== null && canOrder && !pastCutoff;
  const covers = Math.min(count, guests);
  const enough = count >= guests;

  let working = `${guestsLabel(guests)} × 1 serving = ${servingsLabel(guests)}`;
  if (guests < min) working += ` → rounded up to ${min} (minimum order)`;
  if (guests > max) working += ` → capped at ${max} (most per order)`;

  return (
    <article className="flex flex-col gap-2.5 rounded-panel border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        {menu.image_url ? (
          // biome-ignore lint/performance/noImgElement: vendor photos come from Supabase storage, which next/image isn't configured for.
          <img
            src={menu.image_url}
            alt=""
            loading="lazy"
            className="size-14 shrink-0 rounded-card object-cover"
          />
        ) : (
          <SampleImage
            src={sampleFoodImage(menu.title, menu.category)}
            alt={`Sample photo for ${menu.title}`}
            width={160}
            height={160}
            className="size-14 shrink-0 rounded-card object-cover"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="type-body-m-strong text-fg">
            <Link
              href={dishHref}
              className="focus-ring rounded-sm underline-offset-2 hover:underline"
            >
              {menu.title}
            </Link>
          </h2>
          <p className="type-body-s text-fg-secondary">
            {naira.format(menu.price_per_serving)} per serving · min {min}
          </p>
        </div>
        {selected ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Remove ${menu.title} from the plan`}
            className="focus-ring flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary hover:bg-quiet hover:text-fg"
          >
            <Trash2 size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          </button>
        ) : canOrder && !pastCutoff ? (
          <Button
            variant="secondary"
            size="m"
            onClick={() => onChange("auto")}
            aria-label={`Add ${menu.title} to the plan`}
          >
            <Plus {...rowIcon} aria-hidden />
            Add
          </Button>
        ) : null}
      </div>

      {pastCutoff && canOrder && (
        <p className="type-body-s-strong flex items-center gap-1.5 text-warning">
          <Clock {...rowIcon} aria-hidden />
          Ordering for today closed at {menu.cut_off_time?.slice(0, 5)}
        </p>
      )}

      {selected && (
        <>
          <p className="type-body-s flex items-center gap-1.5 text-fg-secondary">
            <Info {...rowIcon} aria-hidden />
            Rule: 1 serving per guest
          </p>
          <p className="type-body-s-strong rounded-[8px] bg-quiet px-3 py-2 text-fg">
            {working}
          </p>

          <div className="flex flex-col gap-1.5">
            <div
              className="h-2 overflow-hidden rounded-full bg-sunken"
              aria-hidden
            >
              <div
                className={cn(
                  "h-full rounded-full",
                  enough ? "bg-success" : "bg-warning",
                )}
                style={{ width: `${(covers / guests) * 100}%` }}
              />
            </div>
            <p
              className={cn(
                "type-body-s-strong flex items-center gap-1.5",
                enough ? "text-success" : "text-warning",
              )}
            >
              {enough ? (
                <Check {...rowIcon} aria-hidden />
              ) : (
                <TriangleAlert {...rowIcon} aria-hidden />
              )}
              {enough
                ? `Covers ${guestsLabel(guests)}${count > guests ? ` · ${servingsLabel(count - guests)} spare` : ""}`
                : `Covers ${covers} of ${guestsLabel(guests)}`}
            </p>
          </div>

          {guests < min && (
            <Alert tone="info" title="Rounded up to the kitchen's minimum">
              {guestsLabel(guests)} need {servingsLabel(guests)}. The minimum
              order for this dish is {servingsLabel(min)}.
            </Alert>
          )}
          {guests > max && (
            <Alert
              tone="warning"
              title={`Up to ${servingsLabel(max)} per order`}
            >
              This kitchen takes up to {servingsLabel(max)} of this dish per
              order. Add another dish to feed the other{" "}
              {guestsLabel(guests - max)}.
            </Alert>
          )}

          <div className="flex items-center justify-between gap-3">
            <QuantityStepper
              label={`servings of ${menu.title}`}
              value={count}
              unit="servings"
              min={min}
              max={max}
              onChange={(next) => onChange(next === suggested ? "auto" : next)}
            />
            <span className="type-numeric-m text-fg">
              {naira.format(menu.price_per_serving * count)}
            </span>
          </div>
          {amount !== "auto" && count !== suggested && (
            <button
              type="button"
              onClick={() => onChange("auto")}
              className="focus-ring type-body-s-strong self-start rounded-sm text-fg-action hover:underline"
            >
              Use suggested {servingsLabel(suggested)}
            </button>
          )}
        </>
      )}
    </article>
  );
}
