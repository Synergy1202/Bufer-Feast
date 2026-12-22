import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { StatusBadge } from "@/components/ds/status-badge";
import { money, todayLagos } from "@/lib/format";
import {
  deliveryDate,
  deliveryWhen,
  isCancelled,
  orderBadge,
  orderReference,
} from "@/lib/order-status";
import { requireAdmin } from "@/lib/server/auth";
import { isPaid, loadAdminOrders, orderTotal } from "../admin-data";
import {
  AdminPage,
  EmptyState,
  FilterSelect,
  SearchField,
  shortDateTime,
  Table,
  TabLinks,
} from "../admin-ui";

export const dynamic = "force-dynamic";

const TABS = {
  all: "All orders",
  awaiting: "Awaiting vendor",
  cancelled: "Cancelled",
} as const;
type Tab = keyof typeof TABS;

const WHEN = {
  today: "Today",
  upcoming: "Upcoming",
  past: "Past",
} as const;

// Enough for a working list; search narrows it further.
const ROW_LIMIT = 200;

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; vendor?: string; when?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.tab && params.tab in TABS ? (params.tab as Tab) : "all";
  const query = (params.q ?? "").trim().toLowerCase().replace(/^#/, "");
  const when = params.when && params.when in WHEN ? (params.when as keyof typeof WHEN) : "";

  const { orders, people } = await loadAdminOrders();

  const awaiting = orders.filter((order) => isPaid(order) && order.status === "pending");
  const cancelled = orders.filter((order) => isCancelled(order.status));
  const inTab = tab === "awaiting" ? awaiting : tab === "cancelled" ? cancelled : orders;

  const vendorIds = [...new Set(orders.map((order) => order.vendor_id).filter(Boolean))] as string[];
  const vendorOptions = vendorIds
    .map((id) => ({ value: id, label: people.get(id)?.name ?? "Unknown kitchen" }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const vendor = params.vendor && vendorIds.includes(params.vendor) ? params.vendor : "";

  const today = todayLagos();
  const shown = inTab
    .filter((order) => !vendor || order.vendor_id === vendor)
    .filter((order) => {
      if (!when) return true;
      const day = deliveryDate(order.scheduled_time);
      if (!day) return false;
      return when === "today" ? day === today : when === "upcoming" ? day > today : day < today;
    })
    .filter((order) => {
      if (!query) return true;
      const customer = people.get(order.user_id ?? "");
      return [
        order.id,
        customer?.name,
        customer?.email,
        people.get(order.vendor_id ?? "")?.name,
        order.delivery_address,
      ].some((value) => value?.toLowerCase().includes(query));
    });

  const counts: Record<Tab, number> = {
    all: orders.length,
    awaiting: awaiting.length,
    cancelled: cancelled.length,
  };
  const filtered = Boolean(query || vendor || when);
  const tabHref = (key: Tab) => (key === "all" ? "/admin/orders" : `/admin/orders?tab=${key}`);

  return (
    <AdminPage
      title="Orders"
      meta={
        <TabLinks
          label="Order lists"
          tabs={(Object.keys(TABS) as Tab[]).map((key) => ({
            href: tabHref(key),
            label: `${TABS[key]} · ${counts[key]}`,
            current: key === tab,
          }))}
        />
      }
    >
      <form className="flex flex-wrap items-center gap-2" action="/admin/orders">
        {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
        <SearchField
          label="Search orders"
          placeholder="Order reference, customer or vendor"
          defaultValue={params.q}
        />
        <FilterSelect
          name="vendor"
          label="Vendor"
          value={vendor}
          options={[{ value: "", label: "Any" }, ...vendorOptions]}
        />
        <FilterSelect
          name="when"
          label="Delivery"
          value={when}
          options={[
            { value: "", label: "Any day" },
            ...Object.entries(WHEN).map(([value, label]) => ({ value, label })),
          ]}
        />
        <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
          Apply
        </button>
        {filtered && (
          <Link
            href={tabHref(tab)}
            className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline"
          >
            Clear
          </Link>
        )}
      </form>

      <Table
        label={TABS[tab]}
        head={["Order", "Customer", "Vendor", "Delivery", "Guests", "Total", "Status"]}
        empty={
          shown.length === 0 ? (
            filtered ? (
              <EmptyState title="No orders match">Try another search or clear the filters.</EmptyState>
            ) : tab === "awaiting" ? (
              <EmptyState title="No orders waiting">Paid orders appear here until their kitchen accepts or rejects them.</EmptyState>
            ) : tab === "cancelled" ? (
              <EmptyState title="No cancelled orders" />
            ) : (
              <EmptyState title="No orders yet">Orders appear here once customers check out.</EmptyState>
            )
          ) : undefined
        }
      >
        {shown.slice(0, ROW_LIMIT).map((order) => {
          const customer = people.get(order.user_id ?? "");
          const kitchen = order.vendor_id ? people.get(order.vendor_id) : null;
          return (
            <tr key={order.id}>
              <td className="whitespace-nowrap">
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                >
                  {orderReference(order.id)}
                </Link>
                <span className="type-caption block text-fg-secondary">
                  Placed {shortDateTime(order.created_at)}
                </span>
              </td>
              <td>
                <span className="type-body-s text-fg">{customer?.name ?? "Unknown customer"}</span>
                {customer?.email && (
                  <span className="type-caption block text-fg-secondary">{customer.email}</span>
                )}
              </td>
              <td className="type-body-s">
                {kitchen ? (
                  <Link
                    href={`/admin/vendors/${kitchen.id}`}
                    className="focus-ring rounded-control hover:underline"
                  >
                    {kitchen.name}
                  </Link>
                ) : (
                  "Unknown kitchen"
                )}
              </td>
              <td className="max-w-[240px]">
                <span className="type-body-s block whitespace-nowrap text-fg">
                  {deliveryWhen(order.scheduled_time, order.delivery_window) || "—"}
                </span>
                {order.delivery_address && (
                  <span className="type-caption block truncate text-fg-secondary" title={order.delivery_address}>
                    {order.delivery_address}
                  </span>
                )}
              </td>
              <td className="type-body-s">{order.headcount ?? "—"}</td>
              <td className="type-body-s whitespace-nowrap">{money(orderTotal(order))}</td>
              <td>
                <StatusBadge {...orderBadge(order.status, order.payment_status)} />
              </td>
            </tr>
          );
        })}
      </Table>
      {shown.length > ROW_LIMIT && (
        <p className="type-caption text-fg-secondary">
          Showing the newest {ROW_LIMIT} of {shown.length} orders. Search or
          filter to find older ones.
        </p>
      )}
    </AdminPage>
  );
}
