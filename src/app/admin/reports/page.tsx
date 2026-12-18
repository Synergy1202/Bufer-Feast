import { Download } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { money } from "@/lib/format";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { deliveryArea } from "../admin-data";
import {
  AdminPage,
  BarList,
  EmptyState,
  StatCard,
  Table,
  TabLinks,
} from "../admin-ui";
import { loadReport, REPORT_PERIODS, type ReportPeriod, reportPeriod } from "./data";

export const dynamic = "force-dynamic";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function weekday(value: string | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Africa/Lagos" }).format(date);
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireAdmin();
  const period = reportPeriod((await searchParams).period);
  const { orders, cancelled, people } = await loadReport(period);

  const reviews = await adminClient()
    .from("vendor_reviews")
    .select("vendor_id, kitchen_rating")
    .eq("is_visible", true);
  if (reviews.error) throw new Error(reviews.error.message);

  const itemSales = orders.reduce((sum, order) => sum + Number(order.total_price ?? 0), 0);

  // Repeat customers: more than one paid order in the period.
  const perCustomer = new Map<string, number>();
  for (const order of orders) {
    if (order.user_id) perCustomer.set(order.user_id, (perCustomer.get(order.user_id) ?? 0) + 1);
  }
  const repeat = [...perCustomer.values()].filter((count) => count > 1).length;

  const byDay = WEEKDAYS.map((day) => ({
    label: day,
    value: orders.filter((order) => weekday(order.scheduled_time) === day).length,
  }));

  const areas = new Map<string, number>();
  for (const order of orders) {
    const area = deliveryArea(order.delivery_address) ?? "Address without an area";
    areas.set(area, (areas.get(area) ?? 0) + 1);
  }
  const areaRows = [...areas.entries()]
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([label, value]) => ({ label, value, tone: "action" as const }));

  const dishes = new Map<string, { name: string; kitchen: string | null; orders: number; servings: number; sales: number }>();
  for (const order of orders) {
    for (const item of order.order_items ?? []) {
      const key = item.menu_id ?? `${order.vendor_id}:${item.dish_name}`;
      const entry = dishes.get(key) ?? {
        name: item.dish_name ?? "Unnamed dish",
        kitchen: order.vendor_id,
        orders: 0,
        servings: 0,
        sales: 0,
      };
      entry.orders += 1;
      entry.servings += Number(item.headcount ?? 0);
      entry.sales += Number(item.total_price ?? 0);
      dishes.set(key, entry);
    }
  }
  const topDishes = [...dishes.values()].sort((a, b) => b.sales - a.sales).slice(0, 10);

  const ratings = new Map<string, { total: number; count: number }>();
  for (const review of reviews.data ?? []) {
    const rating = Number(review.kitchen_rating);
    if (!review.vendor_id || !Number.isFinite(rating)) continue;
    const entry = ratings.get(review.vendor_id as string) ?? { total: 0, count: 0 };
    entry.total += rating;
    entry.count += 1;
    ratings.set(review.vendor_id as string, entry);
  }
  const kitchens = new Map<string, { orders: number; sales: number; cancelled: number }>();
  for (const order of [...orders, ...cancelled]) {
    if (!order.vendor_id) continue;
    const entry = kitchens.get(order.vendor_id) ?? { orders: 0, sales: 0, cancelled: 0 };
    if (cancelled.includes(order)) {
      entry.cancelled += 1;
    } else {
      entry.orders += 1;
      entry.sales += Number(order.total_price ?? 0);
    }
    kitchens.set(order.vendor_id, entry);
  }
  const kitchenRows = [...kitchens.entries()].sort(([, a], [, b]) => b.sales - a.sales);

  const label = REPORT_PERIODS[period].label.toLowerCase();
  const none = orders.length === 0;
  const noneText = `No paid orders ${period === "all" ? "yet" : `placed in the ${label}`}.`;

  return (
    <AdminPage
      title="Reports"
      meta={
        <>
          <TabLinks
            label="Period"
            tabs={(Object.keys(REPORT_PERIODS) as ReportPeriod[]).map((key) => ({
              href: key === "30d" ? "/admin/reports" : `/admin/reports?period=${key}`,
              label: REPORT_PERIODS[key].label,
              current: key === period,
            }))}
          />
          <a
            href={`/admin/reports/export?period=${period}`}
            className={buttonClasses({ variant: "secondary", size: "m" })}
          >
            <Download size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            Export orders CSV
          </a>
        </>
      }
    >
      <p className="type-body-s text-fg-secondary">
        Paid orders placed in the {label === "all time" ? "app so far" : label}. Cancelled orders are left out except
        in the kitchens' cancellation count.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders" value={orders.length} note={`${cancelled.length} cancelled after payment`} />
        <StatCard label="Item sales" value={money(itemSales)} note="Food only, before delivery" />
        <StatCard
          label="Average order"
          value={orders.length ? money(Math.round(itemSales / orders.length)) : "—"}
          note="Food per order"
        />
        <StatCard
          label="Repeat customers"
          value={`${repeat} of ${perCustomer.size}`}
          note="Ordered more than once in the period"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <h2 className="type-heading-s">Orders by delivery day</h2>
          {none ? <p className="type-body-s text-fg-secondary">{noneText}</p> : <BarList rows={byDay} />}
        </Card>
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <h2 className="type-heading-s">Busiest delivery areas</h2>
            <p className="type-caption text-fg-secondary">
              Taken from the area named in each delivery address.
            </p>
          </div>
          {none ? (
            <p className="type-body-s text-fg-secondary">{noneText}</p>
          ) : (
            <BarList
              rows={areaRows}
              format={(value) => `${Math.round((value / orders.length) * 100)}%`}
            />
          )}
        </Card>
      </div>

      <Table
        label={`Top dishes, ${label}`}
        head={["Top dishes", "Kitchen", "Orders", "Servings", "Sales"]}
        empty={none ? <EmptyState title="No dishes sold">{noneText}</EmptyState> : undefined}
      >
        {topDishes.map((dish) => (
          <tr key={`${dish.kitchen}:${dish.name}`}>
            <td className="type-body-s-strong">{dish.name}</td>
            <td className="type-body-s">{people.get(dish.kitchen ?? "")?.name ?? "Unknown kitchen"}</td>
            <td className="type-body-s">{dish.orders}</td>
            <td className="type-body-s">{dish.servings}</td>
            <td className="type-body-s">{money(dish.sales)}</td>
          </tr>
        ))}
      </Table>

      <Table
        label={`Kitchen performance, ${label}`}
        head={["Kitchen performance", "Orders", "Item sales", "Cancelled after payment", "Rating (all time)"]}
        empty={kitchenRows.length === 0 ? <EmptyState title="No kitchen orders">{noneText}</EmptyState> : undefined}
      >
        {kitchenRows.map(([id, kitchen]) => {
          const rating = ratings.get(id);
          return (
            <tr key={id}>
              <td className="type-body-s-strong">
                <Link href={`/admin/vendors/${id}`} className="focus-ring rounded-control hover:underline">
                  {people.get(id)?.name ?? "Unknown kitchen"}
                </Link>
              </td>
              <td className="type-body-s">{kitchen.orders}</td>
              <td className="type-body-s">{money(kitchen.sales)}</td>
              <td className="type-body-s">{kitchen.cancelled}</td>
              <td className="type-body-s">
                {rating
                  ? `${(rating.total / rating.count).toFixed(1)} (${rating.count} ${rating.count === 1 ? "review" : "reviews"})`
                  : "No reviews yet"}
              </td>
            </tr>
          );
        })}
      </Table>

      <p className="type-caption text-fg-secondary">
        On-time delivery isn't reported yet: the app doesn't record when each
        order was delivered.
      </p>
    </AdminPage>
  );
}
