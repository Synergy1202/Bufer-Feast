import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { CustomerPage } from "@/components/customer-page";
import { isCancelled, orderReference } from "@/lib/order-status";
import { loadCustomerOrder } from "../../load-orders";
import { ReportForm } from "./report-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Report a problem",
  robots: { index: false, follow: false },
};

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await loadCustomerOrder(id);
  const back = { href: `/orders/${id}`, label: "Order status" };

  const reportable =
    result?.order.payment_status === "paid" &&
    !isCancelled(result.order.status);

  if (!result || !reportable) {
    return (
      <CustomerPage title="Report a problem" back={back}>
        <p className="type-body-m text-fg-secondary">
          {result
            ? "You can report a problem once an order is paid for. For anything else, contact support."
            : "This order doesn't exist, or it belongs to another account."}
        </p>
      </CustomerPage>
    );
  }

  const { order, kitchenName, problems, problemsAvailable } = result;
  if (problems.some((problem) => problem.status === "open")) {
    return (
      <CustomerPage title="Report a problem" back={back}>
        <p className="type-body-m text-fg-secondary">
          You've already reported a problem on this order, and we're looking
          into it. You'll see the outcome on your order.
        </p>
        <Link href={back.href} className={buttonClasses({ variant: "secondary", className: "w-full sm:w-auto sm:self-start" })}>
          Back to your order
        </Link>
      </CustomerPage>
    );
  }

  return (
    <CustomerPage title="Report a problem" back={back}>
      <ReportForm
        mode={problemsAvailable ? "save" : "send"}
        orderId={order.id}
        reference={orderReference(order.id)}
        kitchenName={kitchenName}
        dishes={(order.order_items ?? []).map((item) => ({
          id: item.id,
          name: item.dish_name ?? "Dish",
        }))}
      />
    </CustomerPage>
  );
}
