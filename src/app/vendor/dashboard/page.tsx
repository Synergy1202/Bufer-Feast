import { Bell, Calendar, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { naira, servingsLabel } from "@/lib/menu-rules";
import { deliveryWhen, orderBadge, orderReference } from "@/lib/order-status";
import { lagosNow, VendorPage } from "../vendor-page";
import {
  ACTIVE_STATUSES,
  currentWeek,
  dayLabel,
  itemsSummary,
  lagosDay,
  loadVendorOrders,
  loadVendorRating,
} from "../vendor-orders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dashboard" };

export default async function VendorDashboardPage() {
  const { vendor, orders } = await loadVendorOrders();
  const rating = await loadVendorRating(vendor.id);

  const week = currentWeek();
  const live = orders.filter((order) => order.status !== "cancelled");
  const waiting = orders
    .filter((order) => order.status === "pending")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const thisWeek = live.filter((order) => {
    const day = lagosDay(order.scheduled_time);
    return day !== null && day >= week[0] && day <= week[6];
  });
  const deliveredThisWeek = thisWeek.filter(
    (order) => order.status === "delivered" || order.status === "completed",
  ).length;
  const salesThisWeek = thisWeek.reduce(
    (sum, order) => sum + Number(order.total_price || 0),
    0,
  );
  const today = week.find((day) => day === lagosDay(new Date())) ?? null;
  const upcoming = live
    .filter(
      (order) =>
        (ACTIVE_STATUSES as readonly string[]).includes(order.status) &&
        (lagosDay(order.scheduled_time) ?? "") >= (today ?? ""),
    )
    .slice(0, 5);

  const next = waiting[0];

  return (
    <VendorPage
      title="Dashboard"
      meta={<span className="type-body-s text-fg-secondary">{lagosNow()}</span>}
    >
      {!vendor.isOpen && (
        <Alert
          tone="warning"
          title="You're closed to new orders"
          action={
            <Link
              href="/vendor/availability"
              className={buttonClasses({ variant: "secondary", size: "m" })}
            >
              Change availability
            </Link>
          }
        >
          Customers can see your kitchen but can't check out until you open
          again.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Stat
          label="Needs response"
          value={String(waiting.length)}
          note={
            waiting.length ? "Paid orders to accept or reject" : "You're up to date"
          }
        />
        <Stat
          label="Orders this week"
          value={String(thisWeek.length)}
          note={`${deliveredThisWeek} delivered`}
        />
        <Stat
          label="Food sales this week"
          value={naira.format(salesThisWeek)}
          note="What customers paid for food"
        />
        <Stat
          label="Rating"
          value={rating ? rating.average.toFixed(1) : "–"}
          note={
            rating
              ? `${rating.count} ${rating.count === 1 ? "review" : "reviews"}`
              : "No reviews yet"
          }
        />
      </div>

      {next && (
        <div className="flex flex-col gap-3 rounded-card bg-warning-subtle p-4 md:flex-row md:items-center md:gap-4 md:px-5">
          <Bell
            size={22}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className="hidden shrink-0 text-warning md:block"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="type-body-m-strong text-fg">
              New order {orderReference(next.id)}
              {next.headcount ? ` · ${servingsLabel(next.headcount)}` : ""}
              {next.scheduled_time
                ? ` · ${deliveryWhen(next.scheduled_time, next.delivery_window)}`
                : ""}
            </p>
            <p className="type-body-s text-fg-secondary">
              {itemsSummary(next)} · {naira.format(Number(next.total_price || 0))}
            </p>
          </div>
          {waiting.length > 1 && (
            <span className="type-body-s-strong text-warning">
              +{waiting.length - 1} more waiting
            </span>
          )}
          <Link
            href={`/vendor/orders/${next.id}`}
            className={buttonClasses({ size: "m", className: "md:shrink-0" })}
          >
            Review order
          </Link>
        </div>
      )}

      <Card className="flex flex-col gap-3 md:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="type-heading-s text-fg">
            This week · {dayLabel(week[0])} – {dayLabel(week[6])}
          </h2>
          <span className="type-body-s text-fg-secondary">
            Accepted and waiting orders, by delivery day
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {week.map((day) => {
            const dayOrders = live.filter(
              (order) => lagosDay(order.scheduled_time) === day,
            );
            const servings = dayOrders.reduce(
              (sum, order) => sum + Number(order.headcount || 0),
              0,
            );
            const pending = dayOrders.filter(
              (order) => order.status === "pending",
            ).length;
            return (
              <li
                key={day}
                className={
                  day === today
                    ? "flex flex-col gap-1 rounded-card border-2 border-ink bg-surface p-3"
                    : "flex flex-col gap-1 rounded-card border border-line bg-surface p-3"
                }
              >
                <span className="type-body-s-strong text-fg">
                  {dayLabel(day)}
                  {day === today && <span className="sr-only"> (today)</span>}
                </span>
                <span className="type-body-s text-fg-secondary">
                  {dayOrders.length === 0
                    ? "No orders"
                    : `${dayOrders.length} ${dayOrders.length === 1 ? "order" : "orders"} · ${servingsLabel(servings)}`}
                </span>
                {pending > 0 && (
                  <span className="type-caption text-warning">
                    {pending} waiting for you
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="flex flex-col gap-3 md:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="type-heading-s text-fg">Coming up</h2>
          <Link
            href="/vendor/orders"
            className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
          >
            All orders
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="type-body-m flex items-center gap-2 text-fg-secondary">
            <Calendar size={18} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            No accepted orders coming up.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {upcoming.map((order) => {
              const badge = orderBadge(order.status, "paid");
              return (
                <li key={order.id}>
                  <Link
                    href={`/vendor/orders/${order.id}`}
                    className="focus-ring flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control py-3 hover:bg-quiet md:px-2"
                  >
                    <span className="type-body-m-strong min-w-[8rem] text-fg">
                      {deliveryWhen(order.scheduled_time, order.delivery_window) ||
                        "No date"}
                    </span>
                    <span className="type-body-s min-w-0 flex-1 text-fg-secondary">
                      {orderReference(order.id)} · {itemsSummary(order)}
                    </span>
                    <StatusBadge status={badge.status} label={badge.label} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {orders.length === 0 && (
        <Card className="flex flex-col items-start gap-3 md:p-5">
          <Store size={24} strokeWidth={2} absoluteStrokeWidth aria-hidden className="text-fg-secondary" />
          <h2 className="type-heading-s text-fg">No orders yet</h2>
          <p className="type-body-m text-fg-secondary">
            Paid orders show up here. Make sure your dishes are published so
            customers can find you.
          </p>
          <Link href="/vendor/menus" className={buttonClasses({ variant: "secondary", size: "m" })}>
            Go to catalogue
          </Link>
        </Card>
      )}
    </VendorPage>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Card className="flex flex-col gap-1 md:p-5">
      <span className="type-body-s text-fg-secondary">{label}</span>
      <span className="type-heading-l break-words text-fg xl:type-display-l">{value}</span>
      <span className="type-caption text-fg-secondary">{note}</span>
    </Card>
  );
}
