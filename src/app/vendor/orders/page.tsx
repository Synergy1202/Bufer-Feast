import { ChevronRight, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { naira, servingsLabel } from "@/lib/menu-rules";
import {
  dateTime,
  deliveryWhen,
  orderBadge,
  orderReference,
} from "@/lib/order-status";
import {
  ACTIVE_STATUSES,
  itemsSummary,
  loadVendorOrders,
  type VendorOrder,
} from "../vendor-orders";
import { VendorPage } from "../vendor-page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Orders" };

const TABS = [
  { id: "new", label: "Needs response" },
  { id: "upcoming", label: "In progress" },
  { id: "past", label: "Past" },
] as const;

type Tab = (typeof TABS)[number]["id"];

function tabFor(order: VendorOrder): Tab {
  if (order.status === "pending") return "new";
  if ((ACTIVE_STATUSES as readonly string[]).includes(order.status)) {
    return "upcoming";
  }
  return "past";
}

export default async function VendorOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ orders }, query] = await Promise.all([
    loadVendorOrders(),
    searchParams,
  ]);
  const counts = { new: 0, upcoming: 0, past: 0 } satisfies Record<Tab, number>;
  for (const order of orders) counts[tabFor(order)] += 1;

  const requested = TABS.find((tab) => tab.id === query.tab)?.id;
  const active: Tab = requested ?? (counts.new > 0 ? "new" : "upcoming");
  const shown = orders.filter((order) => tabFor(order) === active);
  // Newest first for past orders; soonest delivery first otherwise.
  if (active === "past") shown.reverse();

  return (
    <VendorPage title="Orders">
      <nav aria-label="Order lists" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.id}
            href={`/vendor/orders?tab=${tab.id}`}
            aria-current={tab.id === active ? "page" : undefined}
            className="focus-ring type-body-m-strong inline-flex h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-fg hover:bg-quiet aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-fg-inverse"
          >
            {tab.label}
            <span className="type-label-s">{counts[tab.id]}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <Card className="md:p-5">
          <p className="type-body-m text-fg-secondary">
            {active === "new"
              ? "No paid orders are waiting for you."
              : active === "upcoming"
                ? "No accepted orders in progress."
                : "No past orders yet."}
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((order) => {
            const badge = orderBadge(order.status, "paid", order.delivery_provider === "pickup");
            return (
              <li key={order.id}>
                <Link
                  href={`/vendor/orders/${order.id}`}
                  className="focus-ring flex items-center gap-3 rounded-card border border-line bg-surface p-4 hover:border-line-strong md:px-5"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="type-body-m-strong text-fg">
                        {order.delivery_provider === "pickup" ? "Pickup · " : ""}{deliveryWhen(order.scheduled_time, order.delivery_window) ||
                          "No scheduled date"}
                      </span>
                      <StatusBadge status={badge.status} label={badge.label} />
                      {order.allergies && (
                        <span className="type-caption inline-flex items-center gap-1 text-warning">
                          <TriangleAlert size={14} strokeWidth={2} absoluteStrokeWidth aria-hidden />
                          Allergy noted
                        </span>
                      )}
                    </span>
                    <span className="type-body-s text-fg-secondary">
                      {itemsSummary(order)}
                    </span>
                    <span className="type-body-s text-fg-secondary">
                      {orderReference(order.id)}
                      {order.headcount ? ` · ${servingsLabel(order.headcount)}` : ""}
                      {` · ${naira.format(Number(order.total_price || 0))}`}
                      {active === "new" && order.payment_paid_at
                        ? ` · paid ${dateTime(order.payment_paid_at)}`
                        : ""}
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
    </VendorPage>
  );
}
