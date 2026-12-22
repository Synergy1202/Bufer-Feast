import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { orderBadge, orderReference } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import {
  emailKey,
  isOpenSupport,
  loadSenders,
  loadSupportEvents,
  loadSupportRequest,
  loadSupportRequests,
  senderKind,
} from "@/lib/server/support";
import { loadPeople, orderTotal } from "../../admin-data";
import { AdminPage, shortDateTime } from "../../admin-ui";
import { SupportActions } from "./support-actions";

export const dynamic = "force-dynamic";

type RecentOrder = {
  id: string;
  status: string;
  payment_status: string | null;
  total_price: number | null;
  delivery_fee: number | null;
  created_at: string;
};

const CHANGE_TEXT = {
  note: "added a note",
  closed: "closed the message",
  reopened: "opened it again",
} as const;

export default async function AdminSupportMessagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const client = adminClient();
  const request = await loadSupportRequest(client, id);
  if (!request) notFound();

  const [senders, eventsById, all] = await Promise.all([
    loadSenders(client, [request.email]),
    loadSupportEvents(client, request.id),
    loadSupportRequests(client),
  ]);
  const sender = senders.get(emailKey(request.email));
  const events = eventsById.get(request.id) ?? [];
  const others = all.filter(
    (other) => other.id !== request.id && emailKey(other.email) === emailKey(request.email) && request.email,
  );

  const ordersResult =
    sender && sender.role !== "vendor"
      ? await client
          .from("orders")
          .select("id, status, payment_status, total_price, delivery_fee, created_at")
          .eq("user_id", sender.id)
          .order("created_at", { ascending: false })
          .limit(5)
      : null;
  if (ordersResult?.error) throw new Error(ordersResult.error.message);
  const orders = (ordersResult?.data ?? []) as RecentOrder[];

  const admins = await loadPeople(events.map((event) => event.admin_user_id));
  const open = isOpenSupport(request);
  const replyHref = request.email?.includes("@")
    ? `mailto:${request.email}?subject=${encodeURIComponent(`Re: ${request.subject || "Your message to Bufer Feast"}`)}`
    : null;

  const history = [
    { at: request.created_at, text: `${sender?.name ?? request.email ?? "Someone"} sent the message`, detail: null as string | null },
    ...events.map((event) => ({
      at: event.created_at,
      text: `${admins.get(event.admin_user_id ?? "")?.name ?? "An admin"} ${CHANGE_TEXT[event.change]}`,
      detail: event.notes,
    })),
  ];

  return (
    <AdminPage
      title={request.subject || "No subject"}
      back={{ href: open ? "/admin/support" : "/admin/support?tab=closed", label: "Support" }}
      meta={open ? <StatusBadge status="Pending review" label="Open" /> : <StatusBadge status="Delivered" label="Closed" />}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5">
        <div className="flex flex-col gap-4 lg:gap-5">
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">Message</h2>
            <p className="type-body-m whitespace-pre-line break-words text-fg">{request.message || "No message."}</p>
            <p className="type-caption text-fg-secondary">Received {shortDateTime(request.created_at)} from the Contact Support page</p>
          </Card>

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">Sender</h2>
            <dl className="flex flex-col">
              <Detail label="Email">
                {replyHref ? (
                  <a href={replyHref} className="focus-ring rounded-control break-all hover:underline">
                    {request.email}
                  </a>
                ) : (
                  request.email || "None given"
                )}
              </Detail>
              <Detail label="Account">
                {sender ? (
                  <>
                    {sender.role === "vendor" ? (
                      <Link href={`/admin/vendors/${sender.id}`} className="focus-ring rounded-control hover:underline">
                        {sender.name}
                      </Link>
                    ) : sender.role === "admin" ? (
                      sender.name
                    ) : (
                      <Link
                        href={`/admin/customers?q=${encodeURIComponent(request.email ?? "")}`}
                        className="focus-ring rounded-control hover:underline"
                      >
                        {sender.name}
                      </Link>
                    )}
                    <span className="type-caption block font-normal text-fg-secondary">
                      {senderKind(sender)}
                      {sender.status && sender.status !== "active" ? ` · ${sender.status}` : ""}
                    </span>
                  </>
                ) : (
                  <span className="font-normal text-fg-secondary">No account uses this email</span>
                )}
              </Detail>
              {sender?.phone && <Detail label="Phone">{sender.phone}</Detail>}
            </dl>
            <p className="type-caption text-fg-secondary">
              Anyone can use the form, so the email isn't proof of who sent it.
              Check before changing an account or an order.
            </p>
          </Card>

          {sender && sender.role !== "vendor" && sender.role !== "admin" && (
            <Card className="flex flex-col gap-2 p-5">
              <h2 className="type-heading-s">Their recent orders</h2>
              {orders.length === 0 ? (
                <p className="type-body-s text-fg-secondary">No orders yet.</p>
              ) : (
                <ul className="flex flex-col">
                  {orders.map((order) => (
                    <li
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-line border-t py-2.5 first:border-t-0"
                    >
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                      >
                        {orderReference(order.id)}
                        <span className="type-caption block font-normal text-fg-secondary">
                          {shortDateTime(order.created_at)} · {money(orderTotal(order))}
                        </span>
                      </Link>
                      <StatusBadge {...orderBadge(order.status, order.payment_status)} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {others.length > 0 && (
            <Card className="flex flex-col gap-2 p-5">
              <h2 className="type-heading-s">Other messages from this email</h2>
              <ul className="flex flex-col">
                {others.map((other) => (
                  <li
                    key={other.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-line border-t py-2.5 first:border-t-0"
                  >
                    <Link
                      href={`/admin/support/${other.id}`}
                      className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                    >
                      {other.subject || "No subject"}
                      <span className="type-caption block font-normal text-fg-secondary">
                        {shortDateTime(other.created_at)}
                      </span>
                    </Link>
                    {isOpenSupport(other) ? (
                      <StatusBadge status="Pending review" label="Open" />
                    ) : (
                      <StatusBadge status="Delivered" label="Closed" />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:gap-5">
          <SupportActions requestId={request.id} open={open} replyHref={replyHref} />

          <Card className="flex flex-col gap-2 p-5">
            <h2 className="type-heading-s">History</h2>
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
                      <span className="type-caption block whitespace-pre-line text-fg-secondary">{event.detail}</span>
                    )}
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
