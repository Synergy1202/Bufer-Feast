// What a customer is planning to order for: the date, how many guests and the
// occasion. The home page form sets these and /kitchens reads them from the
// URL, so they survive a refresh and can be shared as a link.

export const OCCASIONS = ["Home", "Office", "Event"] as const;
export type Occasion = (typeof OCCASIONS)[number];

export type DeliveryPlan = {
  date: string | null;
  guests: number;
  occasion: Occasion | null;
};

export const DEFAULT_GUESTS = 10;
export const MAX_GUESTS = 1000;

export function lagosToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    new Date(),
  );
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function shortDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

type ParamValue = string | string[] | undefined;

function first(value: ParamValue) {
  return Array.isArray(value) ? value[0] : value;
}

export function readDeliveryPlan(params: Record<string, ParamValue>) {
  const date = first(params.date);
  const guests = Number(first(params.guests));
  const occasion = first(params.occasion)?.toLowerCase();

  return {
    date: date && isIsoDate(date) ? date : null,
    guests:
      Number.isInteger(guests) && guests >= 1 && guests <= MAX_GUESTS
        ? guests
        : DEFAULT_GUESTS,
    occasion:
      OCCASIONS.find((option) => option.toLowerCase() === occasion) ?? null,
  } satisfies DeliveryPlan;
}

export function deliveryPlanQuery(plan: DeliveryPlan) {
  const params = new URLSearchParams({ guests: String(plan.guests) });
  if (plan.date) params.set("date", plan.date);
  if (plan.occasion) params.set("occasion", plan.occasion.toLowerCase());
  return params.toString();
}
