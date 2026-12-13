"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { requireVendor } from "@/lib/server/auth";

const allowedStatuses = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "completed",
  "cancelled",
];

export async function updateOrderStatus(
  orderId: string,
  status: string,
): Promise<void> {
  const vendor = await requireVendor();

  if (!allowedStatuses.includes(status)) {
    throw new Error("Invalid order status.");
  }

  const admin = adminClient();

  const { data: updated, error } = await admin
    .from("orders")
    .update({
      status,
    })
    .eq("id", orderId)
    .eq("vendor_id", vendor.id)
    .eq("payment_status", "paid")
    .select("id");

  if (error) {
    throw new Error(
      `Could not update order status: ${error.message}`,
    );
  }

  if (!updated?.length) {
    throw new Error(
      "This order hasn't been paid for, so it can't be updated yet.",
    );
  }

  revalidatePath("/vendor/orders");
  revalidatePath("/vendor/prep-sheet");
  revalidatePath("/admin/orders");
}