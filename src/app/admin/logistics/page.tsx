import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { deliveryWhen, orderBadge, orderReference } from "@/lib/order-status";
import { requireAdmin } from "@/lib/server/auth";
import { deliveryArea } from "../admin-data";
import { AdminPage, StatCard, Table } from "../admin-ui";
import { BOOKING_BADGE, booking, type Delivery, isOpenDelivery, loadLogistics } from "./data";

export const dynamic = "force-dynamic";

const km = (value: number) => `${value.toLocaleString("en-NG", { maximumFractionDigits: 1 })} km`;

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export default async function AdminLogisticsPage() {
  await requireAdmin();
  const { deliveries, kitchens, people } = await loadLogistics();
  const now = Date.now();

  const live = deliveries.filter((delivery) => delivery.status !== "cancelled");
  const open = deliveries.filter(isOpenDelivery);
  const problems = open.filter((delivery) => booking(delivery) !== "booked");
  const distances = live.map((delivery) => Number(delivery.delivery_distance_km)).filter((value) => value > 0);
  const fees = live.map((delivery) => Number(delivery.delivery_fee)).filter((value) => value > 0);
  const averageDistance = average(distances);
  const averageFee = average(fees);

  const couriers = new Map<string, { count: number; fees: number }>();
  for (const delivery of live) {
    const name = delivery.shipbubble_courier_name?.trim() || "Courier not recorded";
    const entry = couriers.get(name) ?? { count: 0, fees: 0 };
    entry.count += 1;
    entry.fees += Number(delivery.delivery_fee ?? 0);
    couriers.set(name, entry);
  }
  const courierRows = [...couriers.entries()].sort((a, b) => b[1].count - a[1].count);

  const byKitchen = new Map<string, Delivery[]>();
  for (const delivery of live) {
    if (!delivery.vendor_id) continue;
    byKitchen.set(delivery.vendor_id, [...(byKitchen.get(delivery.vendor_id) ?? []), delivery]);
  }

  return (
    <AdminPage title="Logistics">
      <p className="type-body-s text-fg-secondary">
        Deliveries go through Shipbubble. Customers pick a courier at checkout
        at Shipbubble's live price for the trip, and the courier is booked as
        soon as the payment is confirmed. Kitchens deliver only within the
        radius they set.
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Deliveries to come" value={open.length} note="Paid, not yet delivered or cancelled" />
        <StatCard
          label="Courier not booked"
          value={problems.length}
          note={problems.length ? "Book these in Shipbubble" : "Every delivery to come is booked"}
        />
        <StatCard
          label="Average distance"
          value={averageDistance === null ? "—" : km(averageDistance)}
          note={`Kitchen to customer, ${distances.length} paid orders`}
        />
        <StatCard
          label="Average delivery fee"
          value={averageFee === null ? "—" : money(Math.round(averageFee))}
          note="Paid by the customer at checkout"
        />
      </div>

      {problems.length > 0 && (
        <Alert
          tone="danger"
          role="alert"
          title={
            problems.length === 1
              ? "1 paid order has no courier booked"
              : `${problems.length} paid orders have no courier booked`
          }
        >
          <span className="block">
            Booking with Shipbubble failed or never ran, and the app doesn't
            try again. Book a courier for each in the Shipbubble dashboard and
            tell the kitchen.
          </span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {problems.map((delivery) => (
              <Link
                key={delivery.id}
                href={`/admin/orders/${delivery.id}`}
                className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
              >
                {orderReference(delivery.id)} · {deliveryWhen(delivery.scheduled_time, delivery.delivery_window)}
              </Link>
            ))}
          </span>
        </Alert>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="type-heading-s">Deliveries to come</h2>
        <Table
          label="Deliveries to come"
          head={["Delivery", "Order", "Kitchen", "Area", "Distance", "Courier", "Booking"]}
          empty={open.length === 0 ? <p className="type-body-s p-5 text-fg-secondary">No paid deliveries waiting.</p> : undefined}
        >
          {open.map((delivery) => {
            const late = delivery.scheduled_time && new Date(delivery.scheduled_time).getTime() < now;
            const state = booking(delivery);
            return (
              <tr key={delivery.id}>
                <td className="type-body-s">
                  {deliveryWhen(delivery.scheduled_time, delivery.delivery_window) ?? "—"}
                  {late && (
                    <span className="type-caption block text-warning">Time passed; not marked delivered</span>
                  )}
                </td>
                <td>
                  <Link
                    href={`/admin/orders/${delivery.id}`}
                    className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                  >
                    {orderReference(delivery.id)}
                  </Link>
                  <span className="mt-1 block">
                    <StatusBadge {...orderBadge(delivery.status ?? "pending", "paid")} />
                  </span>
                </td>
                <td className="type-body-s">{people.get(delivery.vendor_id ?? "")?.name ?? "Unknown kitchen"}</td>
                <td className="type-body-s">{deliveryArea(delivery.delivery_address) ?? delivery.delivery_address ?? "—"}</td>
                <td className="type-body-s whitespace-nowrap">
                  {delivery.delivery_distance_km ? km(Number(delivery.delivery_distance_km)) : "—"}
                </td>
                <td className="type-body-s">
                  {delivery.shipbubble_courier_name ?? "—"}
                  {delivery.delivery_fee != null && (
                    <span className="type-caption block text-fg-secondary">{money(Number(delivery.delivery_fee))}</span>
                  )}
                </td>
                <td>
                  <StatusBadge {...BOOKING_BADGE[state]} />
                  {delivery.shipbubble_tracking_url && (
                    <a
                      href={delivery.shipbubble_tracking_url}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring type-caption mt-1 block rounded-control text-fg-action hover:underline"
                    >
                      Track<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <section className="flex flex-col gap-3">
          <h2 className="type-heading-s">Kitchens' delivery areas</h2>
          <Table
            label="Kitchens' delivery areas"
            head={["Kitchen", "Kitchen location", "Delivers within", "Deliveries", "Average distance", "Furthest"]}
            empty={kitchens.length === 0 ? <p className="type-body-s p-5 text-fg-secondary">No approved kitchens yet.</p> : undefined}
          >
            {kitchens.map((kitchen) => {
              const theirs = byKitchen.get(kitchen.id) ?? [];
              const theirDistances = theirs.map((delivery) => Number(delivery.delivery_distance_km)).filter((value) => value > 0);
              const furthest = theirDistances.length ? Math.max(...theirDistances) : null;
              const mean = average(theirDistances);
              return (
                <tr key={kitchen.id}>
                  <td>
                    <Link
                      href={`/admin/vendors/${kitchen.id}`}
                      className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                    >
                      {kitchen.business_name ?? "Unnamed kitchen"}
                    </Link>
                    {kitchen.is_open === false && (
                      <span className="type-caption block text-fg-secondary">Not taking orders</span>
                    )}
                  </td>
                  <td className="type-body-s">{kitchen.location ?? <span className="text-warning">Not set</span>}</td>
                  <td className="type-body-s whitespace-nowrap">
                    {kitchen.delivery_radius_km ? km(kitchen.delivery_radius_km) : "—"}
                  </td>
                  <td className="type-body-s">{theirs.length}</td>
                  <td className="type-body-s whitespace-nowrap">{mean === null ? "—" : km(mean)}</td>
                  <td className="type-body-s whitespace-nowrap">{furthest === null ? "—" : km(furthest)}</td>
                </tr>
              );
            })}
          </Table>
        </section>

        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <h2 className="type-heading-s">Couriers</h2>
            <p className="type-caption text-fg-secondary">Paid orders, not cancelled, all time</p>
          </div>
          {courierRows.length === 0 ? (
            <p className="type-body-s text-fg-secondary">No deliveries yet.</p>
          ) : (
            <dl className="flex flex-col">
              {courierRows.map(([name, entry]) => (
                <div key={name} className="flex items-baseline justify-between gap-4 border-line border-t py-2.5 first:border-t-0">
                  <dt className="type-body-s-strong text-fg">{name}</dt>
                  <dd className="type-body-s text-right text-fg-secondary">
                    {entry.count === 1 ? "1 delivery" : `${entry.count} deliveries`} · {money(entry.fees)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-2 p-5">
        <h2 className="type-heading-s">What this page can't show yet</h2>
        <ul className="type-body-s flex list-disc flex-col gap-1 pl-5 text-fg-secondary">
          <li>
            Live courier progress. Shipbubble sends updates, but the app only
            logs them, so pickup and drop-off times are in the Shipbubble
            dashboard. Order statuses here are the ones kitchens set.
          </li>
          <li>
            Fixed delivery zones or fees. Each trip is priced by Shipbubble at
            checkout; the only limit a kitchen sets is its delivery radius.
          </li>
        </ul>
      </Card>
    </AdminPage>
  );
}
