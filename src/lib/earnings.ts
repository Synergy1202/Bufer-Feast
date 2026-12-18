// What kitchens earn. Shared by the admin pages and the kitchen's own
// Earnings page so both work the money out the same way.

// The commission vendors agree to when they apply (src/app/signup/page.tsx).
// Provisional: the final rate isn't decided.
export const COMMISSION_RATE = 0.1;

/** Bufer Feast's commission on a food total, rounded to the naira. */
export function commissionOn(food: number) {
  return Math.round(food * COMMISSION_RATE);
}

/** Commission is taken on completed orders, so only these count as earned. */
export function isEarned(status: string) {
  return status === "delivered" || status === "completed";
}

/** Accepted by the kitchen, not yet delivered. */
export function isInProgress(status: string) {
  return ["confirmed", "preparing", "ready", "out_for_delivery"].includes(status);
}

/** The kitchen's share of an order's food total (delivery fees aren't theirs). */
export function kitchenShareOf(food: number) {
  return food - commissionOn(food);
}
