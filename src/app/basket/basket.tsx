"use client";

import {
  ChevronLeft,
  Clock,
  ShoppingBasket,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { QuantityStepper } from "@/components/ds/quantity-stepper";
import { type CartItem, useCart } from "@/context/cart-context";
import {
  MAX_NOTE_LENGTH,
  readKitchenNote,
  saveKitchenNote,
} from "@/lib/kitchen-notes";
import {
  cutoffTime,
  isPastCutoff,
  lagosClock,
  maximumServings,
  minimumServings,
  naira,
  servingsLabel,
} from "@/lib/menu-rules";
import { takingOrdersNow } from "@/lib/kitchen-schedule";
import { stickyActionBarRef } from "@/lib/sticky-action-bar";
import { type BasketKitchen, type BasketMenu, basketDetails } from "./actions";

export type Details = {
  menus: Map<string, BasketMenu>;
  kitchens: Map<string, BasketKitchen>;
};

export type LineIssue = {
  message: string;
  fix?: { label: string; headcount: number };
};

const icon = { size: 16, strokeWidth: 2, absoluteStrokeWidth: true } as const;

export function lineIssue(
  line: CartItem,
  menu: BasketMenu | undefined,
  details: Details | null | undefined,
  clock: string | null,
): LineIssue | null {
  if (!details) return null;
  if (!menu) {
    return { message: "No longer available. Remove it to check out." };
  }
  const min = minimumServings(menu);
  const max = maximumServings(menu);
  if (line.headcount < min) {
    return {
      message: `The minimum order is ${servingsLabel(min)}.`,
      fix: { label: `Change to ${min}`, headcount: min },
    };
  }
  if (line.headcount > max) {
    return {
      message: `This kitchen takes up to ${servingsLabel(max)} per order.`,
      fix: { label: `Change to ${max}`, headcount: max },
    };
  }
  if (isPastCutoff(menu, clock)) {
    return {
      message: `Ordering for today closed at ${cutoffTime(menu)}. Remove it, or come back tomorrow.`,
    };
  }
  return null;
}

export function Basket() {
  const { items, ready, addToCart, updateQuantity, removeItem } = useCart();
  const [details, setDetails] = useState<Details | null | undefined>(undefined);
  const [priceChanges, setPriceChanges] = useState<Map<string, number>>(
    new Map(),
  );
  const [clock, setClock] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    setClock(lagosClock());
    const timer = window.setInterval(() => setClock(lagosClock()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Look up current prices and limits whenever the set of dishes changes.
  const menuKey = useMemo(
    () => [...new Set(items.map((item) => item.menu_id))].sort().join(","),
    [items],
  );
  useEffect(() => {
    if (!ready || !menuKey) return;
    let cancelled = false;
    basketDetails(menuKey.split(",")).then((result) => {
      if (cancelled) return;
      setDetails(
        result && {
          menus: new Map(result.menus.map((menu) => [menu.id, menu])),
          kitchens: new Map(
            result.kitchens.map((kitchen) => [kitchen.id, kitchen]),
          ),
        },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [ready, menuKey]);

  // Checkout charges today's price, so bring the basket up to date and say so.
  useEffect(() => {
    if (!details) return;
    for (const line of items) {
      const menu = details.menus.get(line.menu_id);
      if (!menu || menu.price_per_serving === line.basePrice) continue;
      setPriceChanges((current) =>
        new Map(current).set(line.id, line.basePrice),
      );
      addToCart({
        ...line,
        dishName: menu.title,
        basePrice: menu.price_per_serving,
        totalPrice: menu.price_per_serving * line.headcount,
      });
    }
  }, [details, items, addToCart]);

  const groups = useMemo(() => {
    const byKitchen = new Map<
      string,
      { vendorId: string; vendorName: string; lines: CartItem[] }
    >();
    for (const item of items) {
      const group = byKitchen.get(item.vendor_id) ?? {
        vendorId: item.vendor_id,
        vendorName: item.vendorName,
        lines: [],
      };
      group.lines.push(item);
      byKitchen.set(item.vendor_id, group);
    }
    return [...byKitchen.values()];
  }, [items]);

  function handleRemove(line: CartItem) {
    removeItem(line.id);
    setAnnouncement(`Removed ${line.dishName} from your cart.`);
  }

  if (!ready) {
    return (
      <Shell>
        <p className="type-body-m text-fg-secondary">Loading your cart…</p>
      </Shell>
    );
  }

  if (items.length === 0) {
    return (
      <Shell>
        <p role="status" className="sr-only">
          {announcement}
        </p>
        <div className="flex flex-col items-center gap-3 rounded-panel border border-line bg-surface px-4 py-12 text-center">
          <ShoppingBasket
            size={28}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className="text-fg-secondary"
          />
          <h2 className="type-heading-s text-fg">Your cart is empty</h2>
          <p className="type-body-s max-w-sm text-fg-secondary">
            Find a kitchen that delivers to you and add dishes for your guests.
          </p>
          <Link
            href="/kitchens"
            className={buttonClasses({ className: "mt-2" })}
          >
            Find food
          </Link>
        </div>
      </Shell>
    );
  }

  const single = groups.length === 1;
  const dishCount = items.length;

  return (
    <Shell>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <p className="type-body-s -mt-2 text-fg-secondary">
        {dishCount} {dishCount === 1 ? "dish" : "dishes"}
        {single ? "" : ` from ${groups.length} kitchens`}
      </p>

      {details === null && (
        <Alert tone="warning" title="We couldn't check your dishes just now">
          Prices and availability will be confirmed at checkout.
        </Alert>
      )}
      {!single && (
        <Alert tone="info" title="Each kitchen is checked out separately">
          You'll pay for and track each kitchen's order on its own.
        </Alert>
      )}

      {groups.map((group) => (
        <KitchenGroup
          key={group.vendorId}
          vendorId={group.vendorId}
          vendorName={
            details?.kitchens.get(group.vendorId)?.name ?? group.vendorName
          }
          lines={group.lines}
          details={details}
          kitchen={details?.kitchens.get(group.vendorId)}
          priceChanges={priceChanges}
          clock={clock}
          pinCheckout={single}
          onChange={(line, headcount) => updateQuantity(line.id, headcount)}
          onRemove={handleRemove}
        />
      ))}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[720px] flex-col gap-3.5 px-4 py-4 md:px-6 md:py-8">
        <Link
          href="/kitchens"
          className="focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 self-start rounded-control pr-2 text-fg-secondary hover:text-fg"
        >
          <ChevronLeft
            size={20}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
          />
          Keep browsing
        </Link>
        <h1 className="type-heading-l text-fg md:type-display-l">Cart</h1>
        {children}
      </div>
    </div>
  );
}

function KitchenGroup({
  vendorId,
  vendorName,
  lines,
  details,
  kitchen,
  priceChanges,
  clock,
  pinCheckout,
  onChange,
  onRemove,
}: {
  vendorId: string;
  vendorName: string;
  lines: CartItem[];
  details: Details | null | undefined;
  kitchen: BasketKitchen | undefined;
  priceChanges: Map<string, number>;
  clock: string | null;
  pinCheckout: boolean;
  onChange: (line: CartItem, headcount: number) => void;
  onRemove: (line: CartItem) => void;
}) {
  const [note, setNote] = useState("");
  useEffect(() => setNote(readKitchenNote(vendorId)), [vendorId]);

  const subtotal = lines.reduce((sum, line) => sum + line.totalPrice, 0);
  const issues = lines.map((line) =>
    lineIssue(line, details?.menus.get(line.menu_id), details, null),
  );
  const issueCount = issues.filter(Boolean).length;
  const closed = Boolean(details && kitchen && (!kitchen.isOpen || (clock && !takingOrdersNow(kitchen.isOpen, kitchen.openingHours))));
  const missingKitchen = Boolean(details && !kitchen);
  const blocked = closed || missingKitchen || issueCount > 0;
  const noteId = `note-${vendorId}`;

  const checkout = blocked ? (
    <Button className="w-full" disabled>
      {issueCount > 0
        ? `Fix ${issueCount} ${issueCount === 1 ? "dish" : "dishes"} to check out`
        : "Checkout unavailable"}
    </Button>
  ) : (
    <Link
      href={`/checkout?vendor=${encodeURIComponent(vendorId)}`}
      className={buttonClasses({ className: "w-full" })}
    >
      {pinCheckout ? "Continue to checkout" : `Check out ${vendorName}`}
    </Link>
  );

  return (
    <section
      aria-label={vendorName}
      className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-4"
    >
      <h2 className="type-heading-s text-fg">
        <Link
          href={`/kitchens/${vendorId}`}
          className="focus-ring rounded-sm underline-offset-2 hover:underline"
        >
          {vendorName}
        </Link>
      </h2>

      {closed && (
        <Alert tone="warning" title="Not taking orders right now">
          This kitchen has paused orders. Check back later, or remove its
          dishes.
        </Alert>
      )}
      {missingKitchen && (
        <Alert tone="warning" title="This kitchen isn't available">
          It's no longer listed on Bufer Feast. Remove its dishes to tidy up
          your cart.
        </Alert>
      )}

      <ul className="flex flex-col">
        {lines.map((line, index) => {
          const menu = details?.menus.get(line.menu_id);
          const issue = issues[index];
          const oldPrice = priceChanges.get(line.id);
          return (
            <li
              key={line.id}
              className="flex flex-col gap-2 border-line border-t py-2.5 last:pb-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h3 className="type-body-m-strong text-fg">
                    <Link
                      href={`/menus/${line.menu_id}`}
                      className="focus-ring rounded-sm underline-offset-2 hover:underline"
                    >
                      {line.dishName}
                    </Link>
                  </h3>
                  <p className="type-body-s text-fg-secondary">
                    {naira.format(line.basePrice)} per serving ·{" "}
                    {servingsLabel(line.headcount)}
                  </p>
                </div>
                <span className="type-numeric-m shrink-0 text-fg">
                  {naira.format(line.totalPrice)}
                </span>
              </div>

              {oldPrice !== undefined && (
                <p className="type-body-s text-fg-secondary">
                  Price updated by the kitchen (was {naira.format(oldPrice)} per
                  serving).
                </p>
              )}
              {issue && (
                <p className="type-body-s-strong flex flex-wrap items-center gap-x-1.5 gap-y-1 text-warning">
                  {issue.message.startsWith("Ordering") ? (
                    <Clock {...icon} aria-hidden />
                  ) : (
                    <TriangleAlert {...icon} aria-hidden />
                  )}
                  {issue.message}
                  {issue.fix && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange(line, issue.fix?.headcount ?? line.headcount)
                      }
                      className="focus-ring rounded-sm text-fg-action underline underline-offset-2"
                    >
                      {issue.fix.label}
                    </button>
                  )}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                {menu || !details ? (
                  <QuantityStepper
                    label={`servings of ${line.dishName}`}
                    value={line.headcount}
                    unit="servings"
                    min={
                      menu ? Math.min(minimumServings(menu), line.headcount) : 1
                    }
                    max={
                      menu
                        ? Math.max(maximumServings(menu), line.headcount)
                        : 999
                    }
                    onChange={(next) => onChange(line, next)}
                  />
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => onRemove(line)}
                  aria-label={`Remove ${line.dishName}`}
                  className="focus-ring type-body-s-strong flex h-11 items-center rounded-control px-2 text-fg-action hover:underline"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-1.5 border-line border-t pt-3">
        <label htmlFor={noteId} className="type-body-s-strong text-fg">
          Special instructions for the kitchen
        </label>
        <textarea
          id={noteId}
          value={note}
          maxLength={MAX_NOTE_LENGTH}
          rows={3}
          onChange={(event) => {
            setNote(event.target.value);
            saveKitchenNote(vendorId, event.target.value);
          }}
          aria-describedby={`${noteId}-help`}
          className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
          placeholder="For example: label the trays, keep one tray mild"
        />
        <p id={`${noteId}-help`} className="type-body-s text-fg-secondary">
          Spice level, packaging, labels. Add allergies at checkout.
        </p>
      </div>

      <FeeList className="border-line border-t pt-2">
        <FeeRow label="Items subtotal" amount={naira.format(subtotal)} />
        <FeeRow type="muted" label="Delivery" amount="Calculated at checkout" />
      </FeeList>

      {pinCheckout ? (
        <>
          <div className="hidden lg:block">{checkout}</div>
          <div
            ref={stickyActionBarRef}
            className="fixed inset-x-0 bottom-0 z-40 border-line border-t bg-surface px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] lg:hidden"
          >
            {checkout}
          </div>
        </>
      ) : (
        checkout
      )}
    </section>
  );
}
