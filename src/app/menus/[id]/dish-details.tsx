"use client";

import { Check, ChevronLeft, Clock, Users } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { QuantityStepper } from "@/components/ds/quantity-stepper";
import { SampleImage } from "@/components/ds/sample-image";
import { useCart } from "@/context/cart-context";
import { type DeliveryPlan, deliveryPlanQuery } from "@/lib/delivery-plan";
import { sampleFoodImage } from "@/lib/sample-images";
import {
  cutoffTime,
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

export type Dish = {
  id: string;
  vendor_id: string;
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

export type DishKitchen = {
  id: string;
  name: string;
  isOpen: boolean;
  openingHours?: string | null;
};

function guestAdvice(dish: Dish, guests: number | null) {
  const min = minimumServings(dish);
  const max = maximumServings(dish);
  if (guests === null) {
    return "Priced per serving. Order one serving for each guest.";
  }
  if (guests < min) {
    return `This dish has a minimum order of ${servingsLabel(min)}, which is more than your ${guests} guests.`;
  }
  if (guests > max) {
    return `This kitchen takes up to ${servingsLabel(max)} of this dish per order, which is fewer than your ${guests} guests.`;
  }
  return `Priced per serving. For ${guests} guests at one serving each, order ${servingsLabel(guests)}.`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-s-strong text-right text-fg">{children}</dd>
    </div>
  );
}

export function DishDetails({
  dish,
  kitchen,
  plan,
  hasPlan,
}: {
  dish: Dish | null;
  kitchen: DishKitchen | null;
  plan: DeliveryPlan;
  hasPlan: boolean;
}) {
  const { items, addToCart, ready } = useCart();
  const [clock, setClock] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  const planQuery = hasPlan ? `?${deliveryPlanQuery(plan)}` : "";
  const line = dish ? items.find((item) => item.id === dish.id) : undefined;

  useEffect(() => {
    setClock(lagosClock());
    const timer = window.setInterval(() => setClock(lagosClock()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Start from what's already in the order, otherwise one serving per guest.
  useEffect(() => {
    if (!dish || !ready || quantity !== null) return;
    setQuantity(
      line?.headcount ?? suggestedServings(dish, hasPlan ? plan.guests : null),
    );
  }, [dish, ready, quantity, line, hasPlan, plan.guests]);

  if (!dish || !kitchen) {
    return (
      <div className="bg-canvas text-fg">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-6 md:px-6 md:py-10">
          <Alert tone="danger" title="We couldn't load this dish" role="alert">
            Please refresh the page or try again in a few minutes.
          </Alert>
        </div>
      </div>
    );
  }

  const min = minimumServings(dish);
  const max = maximumServings(dish);
  const cutoff = cutoffTime(dish);
  const pastCutoff = isPastCutoff(dish, plan.date && clock && plan.date > lagosDateTime().date ? null : clock);
  const count =
    quantity ?? suggestedServings(dish, hasPlan ? plan.guests : null);
  const total = dish.price_per_serving * count;
  const unchanged = line?.headcount === count;
  const blockedReason = !kitchen.isOpen || (clock && !takingOrdersNow(kitchen.isOpen, kitchen.openingHours))
    ? "This kitchen isn't taking orders right now."
    : pastCutoff
      ? `Ordering for today closed at ${cutoff}.`
      : null;

  function handleAdd() {
    if (!dish || !kitchen || blockedReason) return;
    addToCart({
      id: dish.id,
      menu_id: dish.id,
      vendor_id: kitchen.id,
      dishName: dish.title,
      vendorName: kitchen.name,
      basePrice: dish.price_per_serving,
      headcount: count,
      baseServings: dish.base_servings ?? 1,
      totalPrice: total,
    });
    setJustAdded(true);
  }

  const coverage =
    hasPlan && count >= plan.guests
      ? `Covers ${plan.guests} ${plan.guests === 1 ? "guest" : "guests"}`
      : hasPlan
        ? `${plan.guests - count} short of ${plan.guests} guests`
        : null;

  const buttonLabel = line
    ? unchanged
      ? `In your order · ${naira.format(total)}`
      : `Update to ${servingsLabel(count)} · ${naira.format(total)}`
    : `Add ${servingsLabel(count)} · ${naira.format(total)}`;

  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto max-w-[1200px] md:px-6 md:py-6">
        <div className="px-4 pt-3 pb-2 md:p-0 md:pb-4">
          <Link
            href={`/kitchens/${kitchen.id}${planQuery}`}
            className="focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 rounded-control pr-2 text-fg-secondary hover:text-fg"
          >
            <ChevronLeft
              size={20}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
            />
            {kitchen.name}
          </Link>
        </div>

        <div className="grid gap-4 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
          <div className="lg:sticky lg:top-6 lg:self-start">
            {dish.image_url ? (
              // biome-ignore lint/performance/noImgElement: vendor photos come from Supabase storage, which next/image isn't configured for.
              <img
                src={dish.image_url}
                alt={dish.title}
                className="h-[200px] w-full object-cover md:h-[360px] md:rounded-card"
              />
            ) : (
              <SampleImage
                src={sampleFoodImage(dish.title, dish.category)}
                alt={`Sample photo for ${dish.title}`}
                className="h-[200px] w-full rounded-none object-cover md:h-[360px] md:rounded-card"
              />
            )}
          </div>

          <div className="flex flex-col gap-3.5 px-4 pb-6 md:px-0">
            <header className="flex flex-col gap-1">
              <h1 className="type-heading-l text-fg md:type-display-l">
                {dish.title}
              </h1>
              <p className="flex items-baseline gap-2">
                <span className="type-numeric-l text-fg">
                  {naira.format(dish.price_per_serving)}
                </span>
                <span className="type-body-m text-fg-secondary">
                  per serving
                </span>
              </p>
            </header>

            <p className="type-body-s-strong flex items-center gap-2.5 rounded-card bg-action-subtle p-3.5 text-fg">
              <Users
                size={22}
                strokeWidth={2}
                absoluteStrokeWidth
                aria-hidden
                className="shrink-0 text-fg-action"
              />
              <span className="flex flex-col gap-1">
                {guestAdvice(dish, hasPlan ? plan.guests : null)}
                <Link
                  href={`/kitchens/${kitchen.id}/plan?${deliveryPlanQuery(plan)}`}
                  className="focus-ring self-start rounded-sm text-fg-action hover:underline"
                >
                  Plan more dishes for {plan.guests}{" "}
                  {plan.guests === 1 ? "guest" : "guests"}
                </Link>
              </span>
            </p>

            <dl className="flex flex-col gap-2.5 rounded-panel border border-line bg-surface p-4">
              <Fact label="Kitchen">
                <Link
                  href={`/kitchens/${kitchen.id}${planQuery}`}
                  className="focus-ring rounded-sm text-fg-action hover:underline"
                >
                  {kitchen.name}
                </Link>
              </Fact>
              {dish.category && <Fact label="Category">{dish.category}</Fact>}
              <Fact label="Minimum order">{servingsLabel(min)}</Fact>
              {dish.max_supply_limit ? (
                <Fact label="Most per order">
                  {servingsLabel(dish.max_supply_limit)}
                </Fact>
              ) : null}
              {cutoff && (
                <Fact label="Order cut-off">{`${cutoff} each day`}</Fact>
              )}
            </dl>

            {dish.description && (
              <section className="flex flex-col gap-1.5 rounded-panel border border-line bg-surface p-4">
                <h2 className="type-body-m-strong text-fg">About this dish</h2>
                <p className="type-body-s whitespace-pre-line text-fg-secondary">
                  {dish.description}
                </p>
              </section>
            )}

            <section className="flex flex-col gap-1.5 rounded-panel border border-line bg-surface p-4">
              <h2 className="type-body-m-strong text-fg">
                Allergens (declared by the kitchen)
              </h2>
              <p className="type-body-s text-fg-secondary">
                {dish.allergens?.trim() || "None declared."}
              </p>
              <Alert
                tone="info"
                title="Allergy? Tell the kitchen"
                className="mt-1.5"
              >
                Allergen details come from the kitchen. Add any allergies at
                checkout, and check the food before serving.
              </Alert>
            </section>

            <div
              ref={stickyActionBarRef}
              className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2.5 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:static lg:rounded-panel lg:border lg:p-4"
            >
              {blockedReason ? (
                <p className="type-body-s-strong flex items-center gap-1.5 text-warning">
                  <Clock
                    size={16}
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden
                  />
                  {blockedReason}
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="type-body-s-strong text-fg">
                        Quantity
                      </span>
                      {coverage && (
                        <span
                          className={
                            count >= plan.guests
                              ? "type-body-s text-success"
                              : "type-body-s text-fg-secondary"
                          }
                        >
                          {coverage}
                        </span>
                      )}
                    </div>
                    <QuantityStepper
                      label={`servings of ${dish.title}`}
                      value={count}
                      unit="servings"
                      min={min}
                      max={max}
                      onChange={(next) => {
                        setQuantity(next);
                        setJustAdded(false);
                      }}
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleAdd}
                    disabled={!ready || unchanged}
                  >
                    {buttonLabel}
                  </Button>
                </>
              )}
              <p role="status" className="type-body-s empty:hidden">
                {justAdded && (
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-success">
                    <Check
                      size={16}
                      strokeWidth={2}
                      absoluteStrokeWidth
                      aria-hidden
                    />
                    Added to your order.
                    <Link
                      href={`/checkout?vendor=${encodeURIComponent(kitchen.id)}${plan.date ? `&date=${encodeURIComponent(plan.date)}` : ""}`}
                      className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
                    >
                      Continue to checkout
                    </Link>
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
