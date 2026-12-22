import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money, todayLagos } from "@/lib/format";
import { isCancelled } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { countOpenProblems } from "@/lib/server/order-problems";
import { countOpenSupport } from "@/lib/server/support";
import { hasOpenChangeRequest } from "@/lib/vendor-changes";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import {
  type AdminOrder,
  COMMISSION_RATE,
  isPaid,
  loadAdminOrders,
} from "./admin-data";
import {
  AdminPage,
  BarList,
  EmptyState,
  StatCard,
  Table,
  TabLinks,
} from "./admin-ui";

export const dynamic = "force-dynamic";

// Buttons whose labels may need two lines in a narrow card.
const WRAP = "h-auto min-h-10 w-full whitespace-normal py-2 text-center";

const PERIODS = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
} as const;
type Period = keyof typeof PERIODS;

function periodStart(period: Period) {
  const midnight = new Date(`${todayLagos()}T00:00:00+01:00`);
  if (period === "today") return midnight;
  const days = period === "7d" ? 6 : 29;
  return new Date(midnight.getTime() - days * 86_400_000);
}

const placedSince = (orders: AdminOrder[], start: Date) =>
  orders.filter((order) => new Date(order.created_at) >= start);

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireAdmin();
  const { period: asked } = await searchParams;
  const period: Period = asked && asked in PERIODS ? (asked as Period) : "7d";

  const client = adminClient();
  const [{ orders, people }, vendors, applications, reviews] =
    await Promise.all([
      loadAdminOrders(),
      client.from("profiles").select("id, status").eq("role", "vendor"),
      client
        .from("fernami_vendor_applications")
        .select("user_id, status, changes_requested_at, changes_requested_items")
        .in("status", ["pending_review", "pending"]),
      client
        .from("vendor_reviews")
        .select("vendor_id, kitchen_rating")
        .eq("is_visible", true),
    ]);
  for (const result of [vendors, applications, reviews]) {
    if (result.error) throw new Error(result.error.message);
  }

  // Only paid orders count as orders here; unpaid checkouts never reached a kitchen.
  const paid = orders.filter(isPaid);
  const inPeriod = placedSince(paid, periodStart(period));
  const live = inPeriod.filter((order) => !isCancelled(order.status));
  const itemSales = live.reduce(
    (sum, order) => sum + Number(order.total_price ?? 0),
    0,
  );

  const activeVendors = (vendors.data ?? []).filter((vendor) =>
    isApprovedVendorStatus(vendor.status as string),
  ).length;
  const pending = applications.data ?? [];
  const waitingOnVendor = pending.filter(hasOpenChangeRequest).length;
  const toReview = pending.length - waitingOnVendor;

  const awaitingKitchen = paid.filter(
    (order) => order.status === "pending",
  ).length;
  const [openProblems, openSupport] = await Promise.all([
    countOpenProblems(client),
    countOpenSupport(client),
  ]);

  const statusRows = [
    { label: "Awaiting vendor", statuses: ["pending"], tone: "warning" },
    { label: "Confirmed / preparing", statuses: ["confirmed", "preparing", "ready"], tone: "info" },
    { label: "Out for delivery", statuses: ["out_for_delivery"], tone: "info" },
    { label: "Delivered", statuses: ["delivered", "completed"], tone: "success" },
    { label: "Cancelled", statuses: ["cancelled", "canceled"], tone: "danger" },
  ] as const;

  const categories = await categorySales(live);

  const ratings = new Map<string, { total: number; count: number }>();
  for (const review of reviews.data ?? []) {
    const rating = Number(review.kitchen_rating);
    if (!review.vendor_id || !Number.isFinite(rating)) continue;
    const entry = ratings.get(review.vendor_id as string) ?? { total: 0, count: 0 };
    entry.total += rating;
    entry.count += 1;
    ratings.set(review.vendor_id as string, entry);
  }

  const byVendor = new Map<string, { orders: number; sales: number }>();
  for (const order of live) {
    if (!order.vendor_id) continue;
    const entry = byVendor.get(order.vendor_id) ?? { orders: 0, sales: 0 };
    entry.orders += 1;
    entry.sales += Number(order.total_price ?? 0);
    byVendor.set(order.vendor_id, entry);
  }
  const topVendors = [...byVendor.entries()]
    .sort(([, a], [, b]) => b.sales - a.sales)
    .slice(0, 5);

  const label = PERIODS[period].toLowerCase();

  return (
    <AdminPage
      title="Overview"
      meta={
        <TabLinks
          label="Period"
          tabs={Object.entries(PERIODS).map(([value, text]) => ({
            href: value === "7d" ? "/admin" : `/admin?period=${value}`,
            label: text,
            current: value === period,
          }))}
        />
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Paid orders placed"
          value={inPeriod.length}
          note={`${placedSince(paid, periodStart("today")).length} today · ${placedSince(paid, periodStart("30d")).length} in 30 days`}
        />
        <StatCard
          label="Item sales"
          value={money(itemSales)}
          note="Food only, before delivery. Cancelled orders left out."
        />
        <StatCard
          label="Commission"
          value={money(Math.round(itemSales * COMMISSION_RATE))}
          note="At the provisional 10% rate"
        />
        <StatCard
          label="Vendors"
          value={`${activeVendors} active`}
          note={`${pending.length} waiting for verification`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="flex flex-col gap-4 p-5">
          <h2 className="type-heading-s">Orders by status</h2>
          {inPeriod.length > 0 ? (
            <BarList
              rows={statusRows.map((row) => ({
                label: row.label,
                tone: row.tone,
                value: inPeriod.filter((order) =>
                  (row.statuses as readonly string[]).includes(order.status),
                ).length,
              }))}
            />
          ) : (
            <p className="type-body-s text-fg-secondary">
              No paid orders placed {label === "today" ? "today" : `in the ${label}`}.
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <h2 className="type-heading-s">Item sales by category</h2>
          {categories.length > 0 ? (
            <BarList rows={categories} format={money} />
          ) : (
            <p className="type-body-s text-fg-secondary">
              No item sales {label === "today" ? "today" : `in the ${label}`}.
            </p>
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <h2 className="type-heading-s">Needs attention</h2>
          <Link
            href="/admin/vendors"
            className={buttonClasses({
              variant: toReview > 0 ? "primary" : "secondary",
              size: "m",
              className: WRAP,
            })}
          >
            {toReview === 1
              ? "Review 1 vendor application"
              : `Review ${toReview} vendor applications`}
          </Link>
          {waitingOnVendor > 0 && (
            <Link
              href="/admin/vendors?tab=changes"
              className={buttonClasses({ variant: "secondary", size: "m", className: WRAP })}
            >
              {waitingOnVendor} waiting on the applicant
            </Link>
          )}
          {openProblems > 0 && (
            <Link
              href="/admin/problems"
              className={buttonClasses({ variant: "primary", size: "m", className: WRAP })}
            >
              {openProblems === 1
                ? "Resolve 1 order problem"
                : `Resolve ${openProblems} order problems`}
            </Link>
          )}
          {openSupport > 0 && (
            <Link
              href="/admin/support"
              className={buttonClasses({ variant: "secondary", size: "m", className: WRAP })}
            >
              {openSupport === 1
                ? "Answer 1 support message"
                : `Answer ${openSupport} support messages`}
            </Link>
          )}
          <Link
            href="/admin/orders?tab=awaiting"
            className={buttonClasses({ variant: "secondary", size: "m", className: WRAP })}
          >
            {awaitingKitchen === 1
              ? "1 paid order awaiting its kitchen"
              : `${awaitingKitchen} paid orders awaiting kitchens`}
          </Link>
        </Card>
      </div>

      <Table
        label={`Top vendors, ${label}`}
        head={[`Top vendors · ${label}`, "Orders", "Item sales", "Rating", "Status"]}
        empty={
          topVendors.length === 0 ? (
            <EmptyState title="No vendor sales yet">
              Kitchens appear here once they have paid orders {label === "today" ? "today" : `in the ${label}`}.
            </EmptyState>
          ) : undefined
        }
      >
        {topVendors.map(([vendorId, totals]) => {
          const vendor = people.get(vendorId);
          const rating = ratings.get(vendorId);
          return (
            <tr key={vendorId}>
              <td className="type-body-s-strong">
                <Link
                  href={`/admin/vendors/${vendorId}`}
                  className="focus-ring rounded-control hover:underline"
                >
                  {vendor?.name ?? "Unknown kitchen"}
                </Link>
              </td>
              <td className="type-body-s">{totals.orders}</td>
              <td className="type-body-s">{money(totals.sales)}</td>
              <td className="type-body-s">
                {rating
                  ? `${(rating.total / rating.count).toFixed(1)} (${rating.count} ${rating.count === 1 ? "review" : "reviews"})`
                  : "No reviews yet"}
              </td>
              <td>
                {vendor?.status === "suspended" ? (
                  <StatusBadge status="Suspended" />
                ) : isApprovedVendorStatus(vendor?.status) ? (
                  <StatusBadge status="Verified" />
                ) : (
                  <StatusBadge status="Draft" label={vendor?.status ?? "Unknown"} />
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </AdminPage>
  );
}

/** Item sales per menu category, largest first. */
async function categorySales(orders: AdminOrder[]) {
  const items = orders.flatMap((order) => order.order_items ?? []);
  const menuIds = [
    ...new Set(items.map((item) => item.menu_id).filter(Boolean)),
  ] as string[];
  if (menuIds.length === 0) return [];

  const { data, error } = await adminClient()
    .from("menus")
    .select("id, category")
    .in("id", menuIds);
  if (error) throw new Error(error.message);
  const category = new Map(
    (data ?? []).map((menu) => [menu.id as string, (menu.category as string) || "Other"]),
  );

  const totals = new Map<string, number>();
  for (const item of items) {
    const name = (item.menu_id && category.get(item.menu_id)) || "Other";
    totals.set(name, (totals.get(name) ?? 0) + Number(item.total_price ?? 0));
  }
  return [...totals.entries()]
    .sort(([, a], [, b]) => b - a)
    .map(([label, value]) => ({ label, value, tone: "ink" as const }));
}
