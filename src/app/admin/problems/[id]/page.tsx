import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { deliveryWhen, orderBadge, orderReference } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadProblem, problemKindName } from "@/lib/server/order-problems";
import { loadRefunds, refundDay, refundedTotal } from "@/lib/server/refunds";
import { loadPeople, orderTotal } from "../../admin-data";
import { AdminPage, shortDateTime } from "../../admin-ui";
import { problemBadge } from "../badge";
import { ResolveProblem } from "./resolve-problem";

export const dynamic = "force-dynamic";

type Order = {
  id: string;
  vendor_id: string | null;
  status: string;
  payment_status: string | null;
  payment_paid_at: string | null;
  total_price: number | null;
  delivery_fee: number | null;
  coupon_discount?: number | null;
  scheduled_time: string | null;
  delivery_window: string | null;
  created_at: string;
  order_items: { id: string; dish_name: string | null; headcount: number | null; total_price: number | null }[] | null;
};

export default async function AdminProblemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const client = adminClient();
  const problem = await loadProblem(client, id);
  if (!problem) notFound();

  const [orderResult, refundsByOrder] = await Promise.all([
    client
      .from("orders")
      .select(
        "id, vendor_id, status, payment_status, payment_paid_at, total_price, delivery_fee, coupon_discount, scheduled_time, delivery_window, created_at, order_items (id, dish_name, headcount, total_price)",
      )
      .eq("id", problem.order_id)
      .maybeSingle(),
    loadRefunds(client, [problem.order_id]),
  ]);
  if (orderResult.error) throw new Error(orderResult.error.message);
  const order = orderResult.data as unknown as Order | null;
  if (!order) notFound();

  const refunds = refundsByOrder.get(order.id) ?? [];
  const people = await loadPeople([
    problem.customer_id,
    order.vendor_id,
    problem.resolved_by,
    ...refunds.map((refund) => refund.recorded_by),
  ]);
  const customer = people.get(problem.customer_id);
  const kitchen = people.get(order.vendor_id ?? "");
  const collected = orderTotal(order);
  const refunded = refundedTotal(refunds);
  const left = Math.max(0, Math.round((collected - refunded) * 100) / 100);
  const lagosDate = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(value));
  const paidOn = order.payment_paid_at || order.created_at;

  const history = [
    { at: problem.created_at, text: `${customer?.name ?? "The customer"} reported the problem`, detail: null as string | null },
    ...refunds.map((refund) => ({
      at: refund.created_at,
      text: `${people.get(refund.recorded_by)?.name ?? "An admin"} recorded a refund of ${money(refund.amount)}, sent ${refundDay(refund.refunded_on)}`,
      detail: refund.reason,
    })),
    ...(problem.resolved_at
      ? [
          {
            at: problem.resolved_at,
            text: `${people.get(problem.resolved_by ?? "")?.name ?? "An admin"} resolved it${problem.outcome === "refunded" ? " with a refund" : " without a refund"}`,
            detail: problem.resolution_note,
          },
        ]
      : []),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return (
    <AdminPage
      title={`${problemKindName(problem.kind)} · ${orderReference(order.id)}`}
      back={{ href: "/admin/problems", label: "Order problems" }}
      meta={<StatusBadge {...problemBadge(problem)} />}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5">
        <div className="flex flex-col gap-4 lg:gap-5">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">The customer's report</h2>
            {problem.affected_dishes?.length ? (
              <p className="type-body-s-strong text-fg">Dishes: {problem.affected_dishes.join(", ")}</p>
            ) : null}
            <p className="type-body-m whitespace-pre-line text-fg">{problem.details}</p>
            <p className="type-caption text-fg-secondary">Reported {shortDateTime(problem.created_at)}</p>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="type-heading-s">Order</h2>
              <Link
                href={`/admin/orders/${order.id}`}
                className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
              >
                Open the full order
              </Link>
            </div>
            <dl className="flex flex-col">
              <Detail label="Customer">
                {customer?.name ?? "Unknown customer"}
                {customer?.email && (
                  <span className="type-caption block font-normal text-fg-secondary">
                    <a href={`mailto:${customer.email}`} className="focus-ring rounded-control hover:underline">
                      {customer.email}
                    </a>
                    {customer.phone ? ` · ${customer.phone}` : ""}
                  </span>
                )}
              </Detail>
              <Detail label="Kitchen">
                {kitchen ? (
                  <Link href={`/admin/vendors/${kitchen.id}`} className="focus-ring rounded-control hover:underline">
                    {kitchen.name}
                  </Link>
                ) : (
                  "Unknown kitchen"
                )}
                {kitchen?.phone && (
                  <span className="type-caption block font-normal text-fg-secondary">{kitchen.phone}</span>
                )}
              </Detail>
              <Detail label="Delivery">{deliveryWhen(order.scheduled_time, order.delivery_window) || "Not set"}</Detail>
              <Detail label="Status">
                <StatusBadge {...orderBadge(order.status, order.payment_status)} />
              </Detail>
              {(order.order_items ?? []).map((item) => (
                <Detail key={item.id} label={`${item.dish_name ?? "Dish"} × ${item.headcount ?? 0}`}>
                  {money(Number(item.total_price ?? 0))}
                </Detail>
              ))}
              <Detail label="Delivery fee">{money(Number(order.delivery_fee ?? 0))}</Detail>
              {!!order.coupon_discount && <Detail label="Coupon discount">−{money(Number(order.coupon_discount))}</Detail>}
              <Detail label="Customer paid">{money(collected)}</Detail>
              {refunded > 0 && <Detail label="Refunded so far">−{money(refunded)}</Detail>}
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:gap-5">
          {problem.status === "open" ? (
            <ResolveProblem
              problemId={problem.id}
              left={left}
              today={lagosDate(new Date().toISOString())}
              earliest={paidOn ? lagosDate(paidOn) : null}
            />
          ) : (
            <Card className="flex flex-col gap-2 p-5">
              <h2 className="type-heading-s">Resolved</h2>
              <p className="type-body-s text-fg-secondary">
                {problem.outcome === "refunded" ? "With a refund." : "Without a refund."} The customer sees this note:
              </p>
              <p className="type-body-s rounded-control bg-quiet p-3 text-fg">{problem.resolution_note}</p>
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
                    {event.detail && <span className="type-caption block text-fg-secondary">{event.detail}</span>}
                  </span>
                </li>
              ))}
            </ol>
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
