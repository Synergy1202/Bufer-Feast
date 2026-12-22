import { NextResponse } from "next/server";
import { markOrderPaid } from "@/lib/server/paystack";

export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference")?.trim();
  if (!reference)
    return NextResponse.redirect(
      new URL("/orders?payment=not-confirmed", request.url),
    );

  try {
    const result = await markOrderPaid(reference);
    if (result.paid && result.orderId) {
      return NextResponse.redirect(
        new URL(`/orders/${result.orderId}?payment=success`, request.url),
      );
    }
    // Paystack names the order even when the payment failed; the order page
    // only shows it to its owner.
    const orderId =
      "payment" in result ? result.payment?.metadata?.order_id : undefined;
    if (orderId && /^[0-9a-f-]{36}$/i.test(orderId)) {
      return NextResponse.redirect(
        new URL(`/orders/${orderId}?payment=failed`, request.url),
      );
    }
    return NextResponse.redirect(
      new URL("/orders?payment=not-confirmed", request.url),
    );
  } catch (error) {
    console.error("Paystack callback verification failed", error);
    return NextResponse.redirect(
      new URL("/orders?payment=verification-failed", request.url),
    );
  }
}
