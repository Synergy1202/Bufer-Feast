import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ds/card";
import { chipClasses } from "@/components/ds/chip";
import { naira } from "@/lib/menu-rules";
import { deliveryWhen, orderReference, whatsappLink } from "@/lib/order-status";
import { currentWeek, lagosDay, loadVendorOrders } from "../vendor-orders";
import { VendorPage } from "../vendor-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Earnings" };

// The rate vendors accept when they apply (src/app/signup/page.tsx).
const COMMISSION_RATE = 0.1;

const PERIODS = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "all", label: "All time" },
] as const;

export default async function EarningsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ orders }, query] = await Promise.all([
    loadVendorOrders(),
    searchParams,
  ]);
  const period =
    PERIODS.find((option) => option.id === query.period)?.id ?? "week";
  const week = currentWeek();
  const month = (lagosDay(new Date()) as string).slice(0, 7);

  const inPeriod = (day: string | null) =>
    period === "all" ||
    (day !== null &&
      (period === "week"
        ? day >= week[0] && day <= week[6]
        : day.startsWith(month)));

  // Commission applies to completed orders, so only delivered ones count.
  const delivered = orders
    .filter(
      (order) =>
        (order.status === "delivered" || order.status === "completed") &&
        inPeriod(lagosDay(order.scheduled_time)),
    )
    .reverse();
  const sales = delivered.reduce(
    (sum, order) => sum + Number(order.total_price || 0),
    0,
  );
  const commission = Math.round(sales * COMMISSION_RATE);
  const upcoming = orders.filter(
    (order) =>
      ["confirmed", "preparing", "ready", "out_for_delivery"].includes(
        order.status,
      ) && inPeriod(lagosDay(order.scheduled_time)),
  );
  const upcomingSales = upcoming.reduce(
    (sum, order) => sum + Number(order.total_price || 0),
    0,
  );

  return (
    <VendorPage title="Earnings">
      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {PERIODS.map((option) => (
          <Link
            key={option.id}
            href={`/vendor/settlements?period=${option.id}`}
            aria-current={option.id === period ? "page" : undefined}
            className={chipClasses({ selected: option.id === period, size: "compact" })}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Stat label="Food sales, delivered" value={naira.format(sales)} note={`${delivered.length} ${delivered.length === 1 ? "order" : "orders"}`} />
        <Stat label="Commission (10%)" value={commission ? `−${naira.format(commission)}` : naira.format(0)} note="The rate you agreed when you applied" />
        <Stat label="Your share" value={naira.format(sales - commission)} note="Before any refunds" />
        <Stat label="Still in progress" value={naira.format(upcomingSales)} note={`${upcoming.length} accepted, not yet delivered`} />
      </div>

      <Card className="overflow-x-auto p-0 md:p-0">
        {delivered.length === 0 ? (
          <p className="type-body-m p-4 text-fg-secondary md:p-5">
            No delivered orders in this period.
          </p>
        ) : (
          <table className="w-full min-w-[560px] text-left">
            <caption className="sr-only">Delivered orders</caption>
            <thead className="bg-quiet">
              <tr className="type-body-s text-fg-secondary">
                <th scope="col" className="px-4 py-3 font-normal md:px-5">Order</th>
                <th scope="col" className="px-4 py-3 font-normal">Delivered for</th>
                <th scope="col" className="px-4 py-3 text-right font-normal">Food total</th>
                <th scope="col" className="px-4 py-3 text-right font-normal">Commission</th>
                <th scope="col" className="px-4 py-3 text-right font-normal md:px-5">Your share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {delivered.map((order) => {
                const food = Number(order.total_price || 0);
                const cut = Math.round(food * COMMISSION_RATE);
                return (
                  <tr key={order.id} className="type-body-s text-fg">
                    <th scope="row" className="px-4 py-3 md:px-5">
                      <Link href={`/vendor/orders/${order.id}`} className="focus-ring type-body-s-strong rounded-sm hover:underline">
                        {orderReference(order.id)}
                      </Link>
                    </th>
                    <td className="px-4 py-3">{deliveryWhen(order.scheduled_time, null) || "–"}</td>
                    <td className="px-4 py-3 text-right">{naira.format(food)}</td>
                    <td className="px-4 py-3 text-right">−{naira.format(cut)}</td>
                    <td className="type-body-s-strong px-4 py-3 text-right md:px-5">{naira.format(food - cut)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="flex flex-col gap-1 md:p-5">
        <h2 className="type-heading-s text-fg">About payouts</h2>
        <p className="type-body-m text-fg-secondary">
          These figures are worked out from your delivered orders. Payout
          dates and refunds aren't recorded in Bufer Feast yet, so this page
          can't show what has already reached your bank. Delivery fees aren't
          part of your share. For payout questions,{" "}
          <a
            href={whatsappLink("Hello Bufer Feast, I have a question about my vendor payouts.")}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring rounded-sm font-semibold text-fg-action underline"
          >
            message support on WhatsApp
          </a>
          .
        </p>
      </Card>
    </VendorPage>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <Card className="flex flex-col gap-1 md:p-5">
      <span className="type-body-s text-fg-secondary">{label}</span>
      <span className="type-heading-l break-words text-fg xl:type-display-l">{value}</span>
      <span className="type-caption text-fg-secondary">{note}</span>
    </Card>
  );
}
