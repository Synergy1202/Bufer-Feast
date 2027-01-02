import {
  Calendar,
  Check,
  ExternalLink,
  MapPin,
  TriangleAlert,
} from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { FeeList, FeeRow } from "@/components/ds/fee-row";
import { StatusBadge } from "@/components/ds/status-badge";
import { naira, servingsLabel } from "@/lib/menu-rules";
import {
  dateTime,
  deliveryWhen,
  orderBadge,
  orderReference,
} from "@/lib/order-status";
import { loadVendorOrder } from "../../vendor-orders";
import { VendorPage } from "../../vendor-page";
import { OrderActions } from "./order-actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Order" };

const icon = { size: 16, strokeWidth: 2, absoluteStrokeWidth: true } as const;

const OCCASIONS: Record<string, string> = {
  home: "Home",
  office: "Office",
  event: "Event",
  personal: "Personal",
};

export default async function VendorOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { order } = await loadVendorOrder(id);
  const back = { href: "/vendor/orders", label: "Orders" };

  if (!order) {
    return (
      <VendorPage title="Order not found" back={back}>
        <Card className="md:p-5">
          <p className="type-body-m text-fg-secondary">
            This order doesn't exist, isn't yours, or hasn't been paid for yet.
          </p>
        </Card>
      </VendorPage>
    );
  }

  const reference = orderReference(order.id);
  const pickup = order.delivery_provider === "pickup";
  const badge = orderBadge(order.status, "paid", pickup);
  const isNew = order.status === "pending";
  const accepted = !isNew && order.status !== "cancelled";
  const occasion = order.event_type ? OCCASIONS[order.event_type] : null;
  const when = deliveryWhen(order.scheduled_time, order.delivery_window);
  const food = Number(order.total_price || 0);

  return (
    <VendorPage
      title={isNew ? `New order ${reference}` : `Order ${reference}`}
      back={back}
      meta={<StatusBadge status={badge.status} label={badge.label} />}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-5">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-2 md:p-5">
            <h2 className="type-heading-s text-fg">
              {[occasion, order.headcount ? servingsLabel(order.headcount) : null]
                .filter(Boolean)
                .join(" · ") || "Order"}
            </h2>
            <Line icon={<Calendar {...icon} aria-hidden />}>
              {when ? `${pickup ? "Pickup" : "Deliver"} ${when}` : "No date given"}
            </Line>
            <Line icon={<MapPin {...icon} aria-hidden />}>
              {pickup ? "Customer pickup at your kitchen" : accepted || order.status === "cancelled"
                ? order.delivery_address
                : `${order.delivery_distance_km ? `${Number(order.delivery_distance_km).toFixed(1)} km from your kitchen · ` : ""}exact address shown after you accept`}
            </Line>
            {order.payment_paid_at && (
              <p className="type-body-s-strong flex items-start gap-2 text-success">
                <Check {...icon} aria-hidden className="mt-px shrink-0" />
                Paid {dateTime(order.payment_paid_at)}
              </p>
            )}
            {order.shipbubble_tracking_url && accepted && (
              <a
                href={order.shipbubble_tracking_url}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({
                  variant: "secondary",
                  size: "m",
                  className: "mt-1 self-start",
                })}
              >
                Courier tracking
                <ExternalLink {...icon} aria-hidden />
              </a>
            )}
          </Card>

          <Card className="overflow-hidden p-0 md:p-0">
            <table className="w-full text-left">
              <caption className="sr-only">Dishes in this order</caption>
              <thead className="bg-quiet">
                <tr className="type-body-s text-fg-secondary">
                  <th scope="col" className="px-4 py-3 font-normal md:px-5">Dish</th>
                  <th scope="col" className="px-4 py-3 font-normal">Servings</th>
                  <th scope="col" className="hidden px-4 py-3 font-normal sm:table-cell">Per serving</th>
                  <th scope="col" className="px-4 py-3 text-right font-normal md:px-5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(order.order_items ?? []).map((item) => {
                  const total = Number(item.total_price || 0);
                  const servings = Number(item.headcount || 0);
                  return (
                    <tr key={item.id} className="type-body-s text-fg">
                      <th scope="row" className="type-body-s-strong px-4 py-3 md:px-5">
                        {item.dish_name ?? "Dish"}
                      </th>
                      <td className="px-4 py-3">{servings || "–"}</td>
                      <td className="hidden px-4 py-3 sm:table-cell">
                        {servings ? naira.format(total / servings) : "–"}
                      </td>
                      <td className="type-body-s-strong px-4 py-3 text-right md:px-5">
                        {naira.format(total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {(order.special_instructions || order.allergies) && (
            <Card className="flex flex-col gap-3 md:p-5">
              <h2 className="type-heading-s text-fg">Customer notes</h2>
              {order.special_instructions && (
                <p className="type-body-m whitespace-pre-line text-fg">
                  {order.special_instructions}
                </p>
              )}
              {order.allergies && (
                <div className="flex gap-3 rounded-card bg-warning-subtle p-3.5">
                  <TriangleAlert
                    size={20}
                    strokeWidth={2}
                    absoluteStrokeWidth
                    aria-hidden
                    className="shrink-0 text-warning"
                  />
                  <div className="flex flex-col gap-0.5">
                    <p className="type-body-m-strong text-fg">Allergy mentioned</p>
                    <p className="type-body-s text-fg">{order.allergies}</p>
                    {isNew && (
                      <p className="type-body-s text-fg-secondary">
                        Check your recipes before accepting.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <Card className="md:p-5">
            <FeeList>
              <FeeRow type="total" label="Food total" amount={naira.format(food)} />
            </FeeList>
            <p className="type-caption mt-1 text-fg-secondary">
              {pickup ? "Already paid by the customer. No delivery fee for pickup orders." : "Already paid by the customer. The delivery fee is charged separately and isn’t part of this total."}
            </p>
          </Card>
          <OrderActions orderId={order.id} status={order.status} pickup={pickup} />
        </div>
      </div>
    </VendorPage>
  );
}

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="type-body-s flex items-start gap-2 text-fg">
      <span className="mt-px flex shrink-0 text-fg-secondary">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
