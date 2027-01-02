import { Calendar, ChevronRight, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CustomerPage } from "@/components/customer-page";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { StatusBadge } from "@/components/ds/status-badge";
import { naira, servingsLabel } from "@/lib/menu-rules";
import {
  deliveryWhen,
  orderBadge,
  orderReference,
  whatsappLink,
} from "@/lib/order-status";
import { foodTotal, loadCustomerOrders } from "./load-orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My orders",
  robots: { index: false, follow: false },
};

const PAYMENT_NOTICES: Record<string, { title: string; body: string }> = {
  "not-confirmed": {
    title: "We couldn't confirm that payment",
    body: "If money left your account, don't pay again. Contact support and we'll check with Paystack.",
  },
  "verification-failed": {
    title: "We couldn't check that payment",
    body: "Paystack didn't answer in time. If money left your account, don't pay again. Contact support and we'll check for you.",
  },
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [orders, query] = await Promise.all([
    loadCustomerOrders(),
    searchParams,
  ]);
  const notice =
    typeof query.payment === "string"
      ? PAYMENT_NOTICES[query.payment]
      : undefined;

  return (
    <CustomerPage title="My orders">
      {notice && (
        <Alert
          tone="warning"
          title={notice.title}
          role="alert"
          action={
            <a
              href={whatsappLink(
                "Hello Bufer Feast, I paid for an order but it isn't confirmed.",
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: "secondary" })}
            >
              Contact support
            </a>
          }
        >
          {notice.body}
        </Alert>
      )}

      {orders.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-card border border-line bg-surface p-6">
          <ShoppingBag
            size={28}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className="text-fg-secondary"
          />
          <h2 className="type-heading-s text-fg">No orders yet</h2>
          <p className="type-body-m text-fg-secondary">
            Orders you place will show here, so you can follow them to your
            door.
          </p>
          <Link href="/kitchens" className={buttonClasses()}>
            Find food
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map(({ order, kitchenName }) => {
            const badge = orderBadge(order.status, order.payment_status, order.delivery_provider === "pickup");
            const when = deliveryWhen(
              order.scheduled_time,
              order.delivery_window,
            );
            const total = foodTotal(order) + Number(order.delivery_fee || 0) - Number(order.coupon_discount || 0);
            return (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="focus-ring flex items-center gap-3 rounded-card border border-line bg-surface p-4 hover:border-line-strong"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="type-body-m-strong text-fg">
                        {kitchenName}
                      </span>
                      <StatusBadge status={badge.status} label={badge.label} />
                    </span>
                    {when && (
                      <span className="type-body-s flex items-center gap-1.5 text-fg-secondary">
                        <Calendar
                          size={14}
                          strokeWidth={2}
                          absoluteStrokeWidth
                          aria-hidden
                        />
                        {order.delivery_provider === "pickup" ? "Pickup · " : ""}{when}
                      </span>
                    )}
                    <span className="type-body-s text-fg-secondary">
                      {orderReference(order.id)}
                      {order.headcount
                        ? ` · ${servingsLabel(order.headcount)}`
                        : ""}{" "}
                      · {naira.format(total)}
                    </span>
                  </span>
                  <ChevronRight
                    size={20}
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden
                    className="shrink-0 text-fg-secondary"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </CustomerPage>
  );
}
