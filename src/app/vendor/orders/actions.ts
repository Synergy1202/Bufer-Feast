"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { requireVendor } from "@/lib/server/auth";

// The steps a kitchen can take from each status. Anything else is refused,
// so an order can't jump backwards or skip being accepted.
const NEXT_STATUSES: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready"],
  ready: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
};

export type OrderActionState = { error: string; done?: string };

export async function changeOrderStatus(
  _previous: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const orderId = String(formData.get("order_id") ?? "");
  const next = String(formData.get("status") ?? "");

  try {
    const vendor = await requireVendor();
    const admin = adminClient();

    const { data: order, error: readError } = await admin
      .from("orders")
      .select("id, status, payment_status, delivery_provider")
      .eq("id", orderId)
      .eq("vendor_id", vendor.id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!order) return { error: "This order couldn't be found." };
    if (order.payment_status !== "paid") {
      return {
        error: "This order hasn't been paid for, so it can't be updated yet.",
      };
    }
    if (!(order.status === "ready" && order.delivery_provider === "pickup" ? ["delivered"] : NEXT_STATUSES[order.status])?.includes(next)) {
      return {
        error:
          "This order has already moved on. Refresh the page to see its current status.",
      };
    }

    // Only update if nobody else changed it in the meantime.
    const { data: updated, error } = await admin
      .from("orders")
      .update({ status: next })
      .eq("id", orderId)
      .eq("vendor_id", vendor.id)
      .eq("status", order.status)
      .select("id");
    if (error) throw new Error(error.message);
    if (!updated?.length) {
      return {
        error:
          "This order changed while you were looking at it. Refresh the page and try again.",
      };
    }
  } catch (error) {
    console.error("Vendor order status change failed", error);
    return { error: "We couldn't update this order. Please try again." };
  }

  revalidatePath("/vendor/orders");
  revalidatePath(`/vendor/orders/${orderId}`);
  revalidatePath("/vendor/dashboard");
  revalidatePath("/vendor/prep-sheet");
  revalidatePath("/admin/orders");
  revalidatePath(`/orders/${orderId}`);
  return { error: "", done: next };
}
