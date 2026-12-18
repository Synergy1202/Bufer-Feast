import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import {
  deliveryWhen,
  isCancelled,
  orderBadge,
  orderReference,
} from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadPeople, orderTotal } from "../../admin-data";
import { AdminPage, shortDateTime } from "../../admin-ui";
import { statusName } from "../statuses";
import { CorrectStatus } from "./correct-status";

export const dynamic = "force-dynamic";

type Order = {
  id: string;
  user_id: string | null;
  vendor_id: string | null;
  status: string;
  payment_status: string | null;
  payment_reference: string | null;
  payment_paid_at: string | null;
  payment_channel: string | null;
  total_price: number | null;
  delivery_fee: number | null;
  headcount: number | null;
  scheduled_time: string | null;
  delivery_window: string | null;
  delivery_address: string | null;
  event_type: string | null;
  allergies: string | null;
  special_instructions: string | null;
  shipbubble_courier_name: string | null;
  shipbubble_tracking_url: string | null;
  created_at: string;
  order_items:
    | { id: string; dish_name: string | null; headcount: number | null; total_price: number | null }[]
    | null;
};

const COLUMNS = `
  id, user_id, vendor_id, status, payment_status, payment_reference,
  payment_paid_at, payment_channel, total_price, delivery_fee, headcount,
  scheduled_time, delivery_window, delivery_address, event_type, allergies,
  special_instructions, shipbubble_courier_name, shipbubble_tracking_url,
  created_at, order_items (id, dish_name, headcount, total_price)
`;

export default async function AdminOrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const client = adminClient();
  const [orderResult, auditResult] = await Promise.all([
    client.from("orders").select(COLUMNS).eq("id", id).maybeSingle(),
    client
      .from("admin_audit_logs")
      .select("admin_user_id, notes, metadata, created_at")
      .eq("action", "order_status_corrected")
      .order("created_at", { ascending: true }),
  ]);
  if (orderResult.error) throw new Error(orderResult.error.message);
  if (auditResult.error) throw new Error(auditResult.error.message);
  const order = orderResult.data as unknown as Order | null;
  if (!order) notFound();

  const corrections = (
    (auditResult.data ?? []) as {
      admin_user_id: string | null;
      notes: string | null;
      metadata: { order_id?: string; from?: string; to?: string } | null;
      created_at: string;
    }[]
  ).filter((row) => row.metadata?.order_id === id);

  const people = await loadPeople([
    order.user_id,
    order.vendor_id,
    ...corrections.map((row) => row.admin_user_id),
  ]);
  const customer = people.get(order.user_id ?? "");
  const kitchen = people.get(order.vendor_id ?? "");
  const paid = order.payment_status === "paid";

  const history = [
    { at: order.created_at, text: "Order placed", detail: null as string | null },
    ...(order.payment_paid_at
      ? [{ at: order.payment_paid_at, text: "Payment received", detail: order.payment_channel }]
      : []),
    ...corrections.map((row) => ({
      at: row.created_at,
      text: `${people.get(row.admin_user_id ?? "")?.name ?? "An admin"} changed the status from ${statusName(row.metadata?.from)} to ${statusName(row.metadata?.to)}`,
      detail: row.notes,
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return (
    <AdminPage
      title={`Order ${orderReference(order.id)}`}
      back={{ href: "/admin/orders", label: "Orders" }}
      meta={<StatusBadge {...orderBadge(order.status, order.payment_status)} />}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5">
        <div className="flex flex-col gap-4 lg:gap-5">
          {paid && isCancelled(order.status) && (
            <Alert tone="warning" title="Cancelled after payment">
              The customer paid {money(orderTotal(order))}. Refunds aren't
              handled in the app yet, so check the refund in the Paystack
              dashboard.
            </Alert>
          )}

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">Order</h2>
            <dl className="flex flex-col">
              <Detail label="Customer">
                {customer?.name ?? "Unknown customer"}
                {customer?.email && (
                  <span className="type-caption block font-normal text-fg-secondary">
                    {customer.email}
                    {customer.phone ? ` · ${customer.phone}` : ""}
                  </span>
                )}
              </Detail>
              <Detail label="Kitchen">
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
              </Detail>
              <Detail label="Delivery">
                {deliveryWhen(order.scheduled_time, order.delivery_window) || "Not set"}
              </Detail>
              <Detail label="Address">{order.delivery_address || "Not given"}</Detail>
              <Detail label="Guests">{order.headcount ?? "—"}</Detail>
              {order.event_type && (
                <Detail label="Occasion">
                  {order.event_type.charAt(0).toUpperCase() + order.event_type.slice(1)}
                </Detail>
              )}
              {order.allergies && <Detail label="Allergies">{order.allergies}</Detail>}
              {order.special_instructions && (
                <Detail label="Instructions">{order.special_instructions}</Detail>
              )}
              {order.shipbubble_courier_name && (
                <Detail label="Courier">
                  {order.shipbubble_tracking_url ? (
                    <a
                      href={order.shipbubble_tracking_url}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring rounded-control text-fg-action hover:underline"
                    >
                      {order.shipbubble_courier_name} · tracking
                    </a>
                  ) : (
                    order.shipbubble_courier_name
                  )}
                </Detail>
              )}
            </dl>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">Items and payment</h2>
            <dl className="flex flex-col">
              {(order.order_items ?? []).map((item) => (
                <Detail key={item.id} label={`${item.dish_name ?? "Dish"} × ${item.headcount ?? 0}`}>
                  {money(Number(item.total_price ?? 0))}
                </Detail>
              ))}
              <Detail label="Delivery">{money(Number(order.delivery_fee ?? 0))}</Detail>
              <Detail label="Total">{money(orderTotal(order))}</Detail>
              <Detail label="Payment">
                {paid ? "Paid" : order.payment_status === "pending" ? "Started, not finished" : "Not paid"}
                {order.payment_reference && (
                  <span className="type-caption block font-normal text-fg-secondary">
                    Reference {order.payment_reference}
                  </span>
                )}
              </Detail>
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:gap-5">
          {paid ? (
            <CorrectStatus orderId={order.id} current={order.status} />
          ) : (
            <Card className="flex flex-col gap-2 p-5">
              <h2 className="type-heading-s">Correct the status</h2>
              <p className="type-body-s text-fg-secondary">
                This order hasn't been paid for, so it never reached the
                kitchen and its status can't be changed.
              </p>
            </Card>
          )}

          <Card className="flex flex-col gap-2 p-5">
            <h2 className="type-heading-s">Action history</h2>
            <ol className="flex flex-col">
              {history.map((event, index) => (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: events can share a time
                  key={index}
                  className="grid grid-cols-[92px_1fr] gap-3 border-line border-t py-2.5 first:border-t-0"
                >
                  <span className="type-caption text-fg-secondary">{shortDateTime(event.at)}</span>
                  <span className="type-body-s text-fg">
                    {event.text}
                    {event.detail && (
                      <span className="type-caption block text-fg-secondary">{event.detail}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            <p className="type-caption text-fg-secondary">
              Kitchens' own status changes aren't recorded with a time yet;
              admin corrections are.
            </p>
          </Card>
        </div>
      </div>
    </AdminPage>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-line border-t py-2.5 first:border-t-0 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-s-strong text-fg sm:text-right">{children}</dd>
    </div>
  );
}
