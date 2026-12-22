// Ordering rules for a published dish, shared by the storefront and the dish
// page. They mirror what checkout enforces in src/app/checkout/actions.ts, so
// the customer never builds an order that checkout then rejects.

export type MenuLimits = {
  base_servings: number | null;
  min_order_quantity: number | null;
  max_supply_limit: number | null;
  cut_off_time: string | null;
};

export const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

export function minimumServings(menu: MenuLimits) {
  return menu.min_order_quantity || menu.base_servings || 1;
}

export function maximumServings(menu: MenuLimits) {
  return menu.max_supply_limit || 999;
}

/** Servings to start with: one per planned guest, within the dish's limits. */
export function suggestedServings(menu: MenuLimits, guests: number | null) {
  const min = minimumServings(menu);
  return Math.min(maximumServings(menu), Math.max(min, guests ?? min));
}

/** "HH:MM" in Lagos, for comparing against a dish's daily cut-off. */
export function lagosClock() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

export function cutoffTime(menu: MenuLimits) {
  return menu.cut_off_time?.slice(0, 5) || null;
}

export function isPastCutoff(menu: MenuLimits, clock: string | null) {
  const cutoff = cutoffTime(menu);
  return Boolean(cutoff && clock && clock >= cutoff);
}

export function servingsLabel(count: number) {
  return `${count} ${count === 1 ? "serving" : "servings"}`;
}
