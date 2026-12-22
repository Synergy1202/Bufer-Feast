"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCancelled } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireCustomer } from "@/lib/server/auth";
import { PROBLEM_KINDS } from "@/lib/server/order-problems";
import { loadCustomerOrder } from "../../load-orders";

export type ReportState = { error: string } | null;

/**
 * Saves a problem report on one of the customer's own paid orders, for an
 * admin to resolve at /admin/problems. One open report per order.
 */
export async function reportProblem(
  _previous: ReportState,
  formData: FormData,
): Promise<ReportState> {
  const orderId = String(formData.get("orderId") || "");
  const kind = String(formData.get("kind") || "");
  const details = String(formData.get("details") || "").trim();
  const dishes = formData.getAll("dish").map(String);

  if (!(kind in PROBLEM_KINDS)) return { error: "Choose what went wrong." };
  if (details.length < 5) return { error: "Describe the problem in a few words." };
  if (details.length > 1000) return { error: "Keep the description under 1,000 characters." };

  const customer = await requireCustomer();
  const result = await loadCustomerOrder(orderId);
  if (!result) return { error: "This order couldn't be found." };
  const { order, problems, problemsAvailable } = result;
  if (order.payment_status !== "paid" || isCancelled(order.status)) {
    return { error: "Problems can only be reported on paid orders that weren't cancelled." };
  }
  if (!problemsAvailable) {
    return { error: "Reports can't be saved right now. Please send it to support instead." };
  }
  if (problems.some((problem) => problem.status === "open")) {
    return { error: "You've already reported a problem on this order. We're looking into it." };
  }

  const dishNames = new Set((order.order_items ?? []).map((item) => item.dish_name ?? ""));
  const { error } = await adminClient()
    .from("order_problems")
    .insert({
      order_id: order.id,
      customer_id: customer.id,
      kind,
      affected_dishes: dishes.filter((name) => name && dishNames.has(name)),
      details,
      status: "open",
    });
  if (error) {
    console.error("Saving a problem report failed:", error);
    return { error: "We couldn't save your report. Please try again, or send it to support." };
  }

  revalidatePath(`/orders/${order.id}`);
  revalidatePath("/admin", "layout");
  redirect(`/orders/${order.id}?reported=true`);
}
