import { NextResponse } from "next/server";
import { authClient, requireCustomer } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { isDemoMode } from "@/lib/demo/mode";
import { initializePaystackPayment } from "@/lib/server/paystack";

export async function GET(request: Request) {
  const orderId = new URL(request.url).searchParams.get("order_id")?.trim();
  try {
    const customer = await requireCustomer();
    if (!orderId) return NextResponse.json({ message: "Order is required." }, { status: 400 });

    const client = await authClient();
    const { data: order, error } = await client
      .from("orders")
      .select("id, total_price, delivery_fee, coupon_discount, payment_status, payment_reference")
      .eq("id", orderId)
      .eq("user_id", customer.id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!order) return NextResponse.json({ message: "Order not found." }, { status: 404 });
    if (order.payment_status === "paid") return NextResponse.redirect(new URL(`/orders/${order.id}?payment=already-paid`, request.url));
    // Demo mode: a stand-in payment page instead of Paystack.
    if (isDemoMode()) return NextResponse.redirect(new URL(`/demo/pay?order_id=${order.id}`, request.url));

    const payment = await initializePaystackPayment({
      email: customer.email,
      orderId: order.id,
      amountNaira: Number(order.total_price) + Number(order.delivery_fee || 0) - Number(order.coupon_discount || 0),
    });

    const { error: updateError } = await adminClient()
      .from("orders")
      .update({ payment_reference: payment.reference, payment_status: "pending" })
      .eq("id", order.id)
      .eq("user_id", customer.id);
    if (updateError) throw new Error(updateError.message);

    return NextResponse.redirect(payment.authorization_url);
  } catch (error) {
    console.error("Payment initialization failed", error);
    // Back to the order, which explains and offers a retry. The order page
    // checks ownership, so an unknown id just shows "not found".
    if (orderId && /^[0-9a-f-]{36}$/i.test(orderId)) {
      return NextResponse.redirect(new URL(`/orders/${orderId}?payment=start-failed`, request.url));
    }
    const message = error instanceof Error ? error.message : "Unable to start payment.";
    return NextResponse.json({ message }, { status: 500 });
  }
}
