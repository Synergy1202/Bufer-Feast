import { Clock, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ds/card";
import { chipClasses } from "@/components/ds/chip";
import { StatusBadge } from "@/components/ds/status-badge";
import { servingsLabel } from "@/lib/menu-rules";
import {
  deliveryWhen,
  orderBadge,
  orderReference,
  windowLabel,
} from "@/lib/order-status";
import { OrderActions } from "../orders/[id]/order-actions";
import { VendorPage } from "../vendor-page";
import {
  ACTIVE_STATUSES,
  dayLabel,
  lagosDay,
  loadVendorOrders,
} from "../vendor-orders";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Prep list" };

const COOKING = [...ACTIVE_STATUSES, "delivered", "completed"] as string[];

export default async function PrepListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ orders }, query] = await Promise.all([
    loadVendorOrders(),
    searchParams,
  ]);
  const today = lagosDay(new Date()) as string;

  // Accepted orders only: the kitchen shouldn't cook for one it hasn't accepted.
  const accepted = orders.filter((order) => COOKING.includes(order.status));
  const upcomingDays = [
    ...new Set(
      accepted
        .map((order) => lagosDay(order.scheduled_time))
        .filter((day): day is string => Boolean(day && day >= today)),
    ),
  ].sort();
  const days = [...new Set([today, ...upcomingDays])].sort().slice(0, 7);
  const day =
    typeof query.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.day)
      ? query.day
      : today;
  const dayOrders = accepted.filter(
    (order) => lagosDay(order.scheduled_time) === day,
  );
  const toCook = dayOrders.filter((order) =>
    (ACTIVE_STATUSES as readonly string[]).includes(order.status),
  );
  const waiting = orders.filter(
    (order) =>
      order.status === "pending" && lagosDay(order.scheduled_time) === day,
  ).length;

  // Dish × order grid for what still needs cooking.
  const dishes = [
    ...new Set(
      toCook.flatMap((order) =>
        (order.order_items ?? []).map((item) => item.dish_name ?? "Dish"),
      ),
    ),
  ];
  const servingsOf = (orderIndex: number, dish: string) =>
    (toCook[orderIndex].order_items ?? [])
      .filter((item) => (item.dish_name ?? "Dish") === dish)
      .reduce((sum, item) => sum + Number(item.headcount || 0), 0);

  return (
    <VendorPage
      title={`Prep list · ${day === today ? "Today" : dayLabel(day)}`}
      meta={<PrintButton />}
    >
      <nav aria-label="Delivery day" className="flex flex-wrap gap-2 print:hidden">
        {days.map((option) => (
          <Link
            key={option}
            href={`/vendor/prep-sheet?day=${option}`}
            aria-current={option === day ? "page" : undefined}
            className={chipClasses({ selected: option === day, size: "compact" })}
          >
            {option === today ? `Today · ${dayLabel(option)}` : dayLabel(option)}
          </Link>
        ))}
      </nav>

      {waiting > 0 && (
        <div className="type-body-s flex items-start gap-2 rounded-card bg-warning-subtle p-3.5 text-fg print:hidden">
          <TriangleAlert size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden className="mt-px shrink-0 text-warning" />
          <span>
            {waiting} paid {waiting === 1 ? "order for this day is" : "orders for this day are"}{" "}
            waiting for you to accept or reject.{" "}
            <Link href="/vendor/orders?tab=new" className="font-semibold text-fg-action underline">
              Review
            </Link>
          </span>
        </div>
      )}

      <Card className="flex flex-col gap-3 md:p-5">
        <h2 className="type-heading-s text-fg">
          What to prepare ({toCook.length} {toCook.length === 1 ? "order" : "orders"})
        </h2>
        {toCook.length === 0 ? (
          <p className="type-body-m text-fg-secondary">
            Nothing left to cook for this day.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full text-left">
              <caption className="sr-only">Servings per dish and order</caption>
              <thead className="bg-quiet">
                <tr className="type-body-s text-fg-secondary">
                  <th scope="col" className="px-4 py-3 font-normal">Dish</th>
                  <th scope="col" className="px-4 py-3 font-normal">Total</th>
                  {toCook.map((order) => (
                    <th key={order.id} scope="col" className="whitespace-nowrap px-4 py-3 font-normal">
                      {orderReference(order.id)}
                      {windowLabel(order.delivery_window) ? ` · ${windowLabel(order.delivery_window)}` : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {dishes.map((dish) => {
                  const perOrder = toCook.map((_, index) => servingsOf(index, dish));
                  const total = perOrder.reduce((sum, value) => sum + value, 0);
                  return (
                    <tr key={dish} className="type-body-s text-fg">
                      <th scope="row" className="type-body-s-strong px-4 py-3">{dish}</th>
                      <td className="type-body-s-strong whitespace-nowrap px-4 py-3">{servingsLabel(total)}</td>
                      {perOrder.map((value, index) => (
                        <td key={toCook[index].id} className="px-4 py-3">{value || "–"}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {dayOrders.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dayOrders.map((order) => {
            const badge = orderBadge(order.status, "paid");
            return (
              <li key={order.id} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4 md:p-5">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/vendor/orders/${order.id}`} className="focus-ring type-body-m-strong rounded-sm text-fg hover:underline">
                    {orderReference(order.id)}
                  </Link>
                  <StatusBadge status={badge.status} label={badge.label} />
                </div>
                <p className="type-body-s-strong flex items-center gap-2 text-fg">
                  <Clock size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
                  {deliveryWhen(order.scheduled_time, order.delivery_window)}
                </p>
                <p className="type-body-s text-fg-secondary">
                  {(order.order_items ?? [])
                    .map((item) => `${item.headcount ?? 0} × ${item.dish_name ?? "Dish"}`)
                    .join(" · ")}
                </p>
                {order.special_instructions && (
                  <p className="type-body-s text-fg">Note: {order.special_instructions}</p>
                )}
                {order.allergies && (
                  <p className="type-body-s flex items-start gap-1.5 text-warning">
                    <TriangleAlert size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden className="mt-0.5 shrink-0" />
                    Allergy: {order.allergies}
                  </p>
                )}
                <div className="print:hidden [&>*]:border-0 [&>*]:p-0 [&>*]:shadow-none md:[&>*]:p-0">
                  <OrderActions orderId={order.id} status={order.status} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </VendorPage>
  );
}
