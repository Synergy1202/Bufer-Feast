import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { StatusBadge } from "@/components/ds/status-badge";
import { demoClient } from "@/lib/demo/client";
import { isDemoMode } from "@/lib/demo/mode";
import { naira } from "@/lib/menu-rules";
import { orderReference } from "@/lib/order-status";
import { verifiedCustomer } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Demo payment" };

export default async function DemoPayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isDemoMode()) notFound();
  const customer = await verifiedCustomer();
  if (!customer) redirect("/login");
  const orderId = String((await searchParams).order_id ?? "");

  const { data: order } = await demoClient()
    .from("orders")
    .select("id, total_price, delivery_fee, payment_status")
    .eq("id", orderId)
    .eq("user_id", customer.id)
    .maybeSingle();
  if (!order) notFound();
  if (order.payment_status === "paid") redirect(`/orders/${order.id}`);

  const food = Number(order.total_price || 0);
  const delivery = Number(order.delivery_fee || 0);

  return (
    <div className="flex-1 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 px-4 py-8 md:py-12">
        <StatusBadge status="Demo data" />
        <h1 className="type-heading-l text-fg">Demo payment</h1>
        <p className="type-body-m text-fg-secondary">
          This page stands in for Paystack. No card is needed and no money
          moves. Choose what happens to order {orderReference(order.id)}.
        </p>
        <Card className="md:p-5">
          <FeeList>
            <FeeRow label="Food" amount={naira.format(food)} />
            <FeeRow label="Delivery (demo rate)" amount={naira.format(delivery)} />
            <FeeRow type="total" label="Total" amount={naira.format(food + delivery)} />
          </FeeList>
        </Card>
        <form method="post" action="/api/demo/pay" className="flex flex-col gap-2.5">
          <input type="hidden" name="order_id" value={order.id} />
          <button type="submit" name="outcome" value="paid" className={buttonClasses({ className: "w-full" })}>
            Pay {naira.format(food + delivery)}
          </button>
          <button type="submit" name="outcome" value="failed" className={buttonClasses({ variant: "secondary", className: "w-full" })}>
            Simulate a failed payment
          </button>
        </form>
      </div>
    </div>
  );
}
