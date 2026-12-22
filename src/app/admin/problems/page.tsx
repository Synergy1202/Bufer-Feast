import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { orderReference } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadProblems, problemKindName } from "@/lib/server/order-problems";
import { loadRefunds, refundedTotal } from "@/lib/server/refunds";
import { loadPeople, orderTotal } from "../admin-data";
import { AdminPage, EmptyState, shortDateTime, Table, TabLinks } from "../admin-ui";
import { problemBadge } from "./badge";

export const dynamic = "force-dynamic";

export default async function AdminProblemsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const tab = (await searchParams).tab === "resolved" ? "resolved" : "open";

  const client = adminClient();
  const { problems, available } = await loadProblems(client);
  const open = problems.filter((problem) => problem.status === "open");
  const resolved = problems.filter((problem) => problem.status === "resolved");
  // Oldest open report first: it has waited longest.
  const shown = tab === "open" ? [...open].reverse() : resolved;

  const orderIds = [...new Set(shown.map((problem) => problem.order_id))];
  const [ordersResult, refunds] = await Promise.all([
    orderIds.length
      ? client.from("orders").select("id, vendor_id, total_price, delivery_fee").in("id", orderIds)
      : Promise.resolve({ data: [], error: null }),
    loadRefunds(client, orderIds),
  ]);
  if (ordersResult.error) throw new Error(ordersResult.error.message);
  const orders = new Map(
    ((ordersResult.data ?? []) as { id: string; vendor_id: string | null; total_price: number | null; delivery_fee: number | null }[]).map(
      (order) => [order.id, order],
    ),
  );
  const people = await loadPeople([
    ...shown.map((problem) => problem.customer_id),
    ...[...orders.values()].map((order) => order.vendor_id),
  ]);

  return (
    <AdminPage
      title="Order problems"
      meta={
        <TabLinks
          label="Reports"
          tabs={[
            { href: "/admin/problems", label: `Open · ${open.length}`, current: tab === "open" },
            { href: "/admin/problems?tab=resolved", label: `Resolved · ${resolved.length}`, current: tab === "resolved" },
          ]}
        />
      }
    >
      <p className="type-body-s text-fg-secondary">
        Problems customers report on paid orders. Check with the kitchen if
        needed, send any refund from the Paystack dashboard, then resolve the
        report with a note the customer sees on their order.
      </p>

      {!available && (
        <Alert tone="info" title="Problem reports aren't switched on yet">
          Run the database update 202612190004_order_problems.sql. Until then,
          customers send reports to support by WhatsApp or email.
        </Alert>
      )}

      <Table
        label={tab === "open" ? "Open reports" : "Resolved reports"}
        head={["Reported", "Problem", "Order", "Customer", "Kitchen", "Paid / refunded", "Status"]}
        empty={
          shown.length === 0 ? (
            <EmptyState title={tab === "open" ? "No open reports" : "No resolved reports yet"}>
              {tab === "open" ? "New reports from customers appear here." : undefined}
            </EmptyState>
          ) : undefined
        }
      >
        {shown.map((problem) => {
          const order = orders.get(problem.order_id);
          const refunded = refundedTotal(refunds.get(problem.order_id));
          return (
            <tr key={problem.id}>
              <td className="type-body-s whitespace-nowrap">{shortDateTime(problem.created_at)}</td>
              <td className="max-w-[260px]">
                <Link
                  href={`/admin/problems/${problem.id}`}
                  className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                >
                  {problemKindName(problem.kind)}
                </Link>
                <span className="type-caption line-clamp-2 block text-fg-secondary">{problem.details}</span>
              </td>
              <td className="type-body-s whitespace-nowrap">
                <Link href={`/admin/orders/${problem.order_id}`} className="focus-ring rounded-control hover:underline">
                  {orderReference(problem.order_id)}
                </Link>
              </td>
              <td className="type-body-s">{people.get(problem.customer_id)?.name ?? "Unknown customer"}</td>
              <td className="type-body-s">{people.get(order?.vendor_id ?? "")?.name ?? "Unknown kitchen"}</td>
              <td className="type-body-s whitespace-nowrap">
                {order ? money(orderTotal(order)) : "—"}
                {refunded > 0 && (
                  <span className="type-caption block text-fg-secondary">−{money(refunded)} refunded</span>
                )}
              </td>
              <td>
                <StatusBadge {...problemBadge(problem)} />
              </td>
            </tr>
          );
        })}
      </Table>
    </AdminPage>
  );
}
