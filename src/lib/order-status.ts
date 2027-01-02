// How a customer's order is described on the orders pages. Statuses are the
// ones vendors can set (src/app/api/vendor/orders/[id]/status/route.ts);
// payment status comes from Paystack (src/lib/server/paystack.ts).

import type { BadgeStatus } from "@/components/ds/status-badge";

export const ORDER_FLOW = [
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
] as const;

export const STEP_TITLES: Record<(typeof ORDER_FLOW)[number], string> = {
  confirmed: "Kitchen confirmed",
  preparing: "Preparing",
  ready: "Ready for dispatch",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

// Steps that are a moment rather than a stretch of work.
const INSTANT = new Set(["confirmed", "ready", "delivered"]);

export type StepState = "done" | "current" | "upcoming";

/** State of each step in ORDER_FLOW for a paid order. */
export function stepStates(status: string): StepState[] {
  const reached = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  return ORDER_FLOW.map((step, index) => {
    if (reached === -1) return index === 0 ? "current" : "upcoming";
    if (index < reached) return "done";
    if (index === reached) return INSTANT.has(step) ? "done" : "current";
    return "upcoming";
  });
}

export function isCancelled(status: string) {
  return status === "cancelled" || status === "canceled";
}

export function isDelivered(status: string) {
  return status === "delivered" || status === "completed";
}

/** The badge for an order, taking payment into account. */
export function orderBadge(
  status: string,
  paymentStatus: string | null,
  pickup = false,
): { status: BadgeStatus; label?: string } {
  if (isCancelled(status)) return { status: "Rejected", label: "Cancelled" };
  if (isDelivered(status)) return { status: "Delivered", ...(pickup ? { label: "Collected" } : {}) };
  if (paymentStatus !== "paid") {
    return paymentStatus === "pending"
      ? { status: "Pending review", label: "Payment pending" }
      : { status: "Payment failed", label: "Not paid" };
  }
  switch (status) {
    case "confirmed":
      return { status: "Confirmed" };
    case "preparing":
      return { status: "Preparing" };
    case "ready":
      return { status: "Ready for dispatch", ...(pickup ? { label: "Ready for pickup" } : {}) };
    case "out_for_delivery":
      return { status: "Out for delivery" };
    default:
      return { status: "Awaiting vendor" };
  }
}

export function orderReference(id: string) {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

const WINDOW_LABELS: Record<string, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
};

/** "Afternoon" for a stored delivery window such as "afternoon". */
export function windowLabel(deliveryWindow: string | null) {
  return deliveryWindow ? (WINDOW_LABELS[deliveryWindow] ?? deliveryWindow) : null;
}

/**
 * "Thu 17 Dec · Afternoon · 14:30". Checkout stores midday when the customer
 * gave no exact time, so 12:00 is not shown as a chosen time.
 */
export function deliveryWhen(
  scheduledTime: string | null,
  deliveryWindow: string | null,
) {
  const parts: string[] = [];
  const date = scheduledTime ? new Date(scheduledTime) : null;
  if (date && !Number.isNaN(date.getTime())) {
    parts.push(
      new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "Africa/Lagos",
      }).format(date),
    );
  }
  if (deliveryWindow) {
    parts.push(WINDOW_LABELS[deliveryWindow] ?? deliveryWindow);
  }
  if (date && !Number.isNaN(date.getTime())) {
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Africa/Lagos",
    }).format(date);
    parts.push(time);
  }
  return parts.join(" · ");
}

/** Lagos date of the delivery, as YYYY-MM-DD, for search links. */
export function deliveryDate(scheduledTime: string | null) {
  const date = scheduledTime ? new Date(scheduledTime) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(
    date,
  );
}

export function dateTime(value: string | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}

// Support contacts, as on /support.
export const SUPPORT_WHATSAPP = "2349131246555";
export const SUPPORT_EMAIL = "buferfeast@gmail.com";

export function whatsappLink(message: string) {
  return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}

export function emailLink(subject: string, body: string) {
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
