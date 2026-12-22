import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { demoClient } from "@/lib/demo/client";
import { isDemoMode } from "@/lib/demo/mode";
import { verifiedCustomer } from "@/lib/server/auth";
import { guard } from "@/lib/server/http";

export const dynamic = "force-dynamic";

/**
 * Demo mode only: plays the part of Paystack for one of your orders. A route
 * rather than a server action, because the pay page is often still showing
 * the /api/payments/initialize address it was redirected from.
 */
export async function POST(request: Request) {
  if (!isDemoMode()) return new NextResponse(null, { status: 404 });
  guard(request);
  const goTo = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);

  const customer = await verifiedCustomer();
  if (!customer) return goTo("/login");

  const form = await request.formData();
  const orderId = String(form.get("order_id") ?? "");
  const paid = form.get("outcome") === "paid";
  const db = demoClient();

  const { data: order } = await db
    .from("orders")
    .select("id, payment_status")
    .eq("id", orderId)
    .eq("user_id", customer.id)
    .maybeSingle();
  if (!order) return goTo("/orders");

  if (paid && order.payment_status !== "paid") {
    await db
      .from("orders")
      .update({
        payment_status: "paid",
        payment_reference: `demo-${Date.now()}`,
        payment_paid_at: new Date().toISOString(),
        payment_channel: "demo",
      })
      .eq("id", orderId);
  }

  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
  revalidatePath("/vendor", "layout");
  return goTo(`/orders/${orderId}?payment=${paid ? "success" : "failed"}`);
}
