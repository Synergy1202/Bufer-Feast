import { Download } from "lucide-react";
import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { orderReference } from "@/lib/order-status";
import { requireAdmin } from "@/lib/server/auth";
import { refundedTotal } from "@/lib/server/refunds";
import { paymentSplit } from "../admin-data";
import {
  AdminPage,
  EmptyState,
  SearchField,
  StatCard,
  shortDateTime,
  Table,
  TabLinks,
} from "../admin-ui";
import {
  FINANCE_PERIODS,
  type FinancePeriod,
  financePeriod,
  loadPayments,
  paidAt,
} from "./data";

export const dynamic = "force-dynamic";

export default async function AdminFinancialsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; view?: string; q?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const period = financePeriod(params.period);
  const view = params.view === "unpaid" ? "unpaid" : "paid";
  const query = (params.q ?? "").trim().toLowerCase().replace(/^#/, "");

  const { paid, unpaid, people, refunds } = await loadPayments(period);

  const totals = paid.reduce(
    (sum, order) => {
      const split = paymentSplit(order);
      sum.collected += split.collected;
      sum.delivery += split.delivery;
      sum.commission += split.commission;
      if (!split.cancelled) sum.discounts += split.discount;
      sum.kitchens += split.kitchenShare;
      const refunded = refundedTotal(refunds.get(order.id));
      sum.refunded += refunded;
      // Cancelled after payment, with money still to send back.
      if (split.cancelled && refunded < split.collected) {
        sum.owedCount += 1;
        sum.owedAmount += split.collected - refunded;
      }
      return sum;
    },
    { collected: 0, delivery: 0, commission: 0, discounts: 0, kitchens: 0, refunded: 0, owedCount: 0, owedAmount: 0 },
  );

  const matches = (order: (typeof paid)[number]) =>
    !query ||
    [
      order.id,
      order.payment_reference,
      people.get(order.user_id ?? "")?.name,
      people.get(order.user_id ?? "")?.email,
      people.get(order.vendor_id ?? "")?.name,
    ].some((value) => value?.toLowerCase().includes(query));
  const shown = (view === "paid" ? paid : unpaid).filter(matches);

  const href = (changes: { period?: FinancePeriod; view?: string }) => {
    const next = new URLSearchParams();
    const p = changes.period ?? period;
    const v = changes.view ?? view;
    if (p !== "30d") next.set("period", p);
    if (v !== "paid") next.set("view", v);
    const search = next.toString();
    return `/admin/financials${search ? `?${search}` : ""}`;
  };
  const label = FINANCE_PERIODS[period].label.toLowerCase();

  return (
    <AdminPage
      title="Financials"
      meta={
        <>
          <TabLinks
            label="Period"
            tabs={(Object.keys(FINANCE_PERIODS) as FinancePeriod[]).map((key) => ({
              href: href({ period: key }),
              label: FINANCE_PERIODS[key].label,
              current: key === period,
            }))}
          />
          <a
            href={`/admin/financials/export?period=${period}`}
            className={buttonClasses({ variant: "secondary", size: "m" })}
          >
            <Download size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            Export CSV
          </a>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Collected"
          value={money(totals.collected)}
          note={`${paid.length} successful ${paid.length === 1 ? "payment" : "payments"}${totals.refunded > 0 ? ` · ${money(totals.refunded)} refunded` : ""}`}
        />
        <StatCard label="Commission" value={money(totals.commission)} note={`Gross commission, ${money(totals.discounts)} in coupon discounts; after coupons ${money(totals.commission - totals.discounts)}`} />
        <StatCard label="Kitchens' share" value={money(totals.kitchens)} note="Food less commission. Payouts are on the Payouts page" />
        <StatCard label="Delivery fees" value={money(totals.delivery)} note="Collected with each order" />
      </div>

      {totals.owedCount > 0 && (
        <Alert
          tone="warning"
          title={`${totals.owedCount} cancelled ${totals.owedCount === 1 ? "order hasn't" : "orders haven't"} been fully refunded (${money(totals.owedAmount)} still to send)`}
        >
          Send each refund from the Paystack dashboard, then record it on the
          order's page. Cancelled orders count in Collected but not in
          commission or kitchens' share.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabLinks
          label="Payments"
          tabs={[
            { href: href({ view: "paid" }), label: `Successful · ${paid.length}`, current: view === "paid" },
            { href: href({ view: "unpaid" }), label: `Not paid · ${unpaid.length}`, current: view === "unpaid" },
          ]}
        />
        <form className="flex min-w-[280px] flex-1 flex-wrap items-center justify-end gap-2" action="/admin/financials">
          {period !== "30d" && <input type="hidden" name="period" value={period} />}
          {view !== "paid" && <input type="hidden" name="view" value={view} />}
          <SearchField label="Search payments" placeholder="Reference, order, customer or vendor" defaultValue={params.q} />
          <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
            Search
          </button>
          {query && (
            <Link href={href({})} className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline">
              Clear
            </Link>
          )}
        </form>
      </div>

      {view === "paid" ? (
        <Table
          label={`Successful payments, ${label}`}
          head={["Reference", "Order", "Paid", "Customer paid", "Commission", "Kitchen share", "Delivery", "Status"]}
          empty={
            shown.length === 0 ? (
              <EmptyState title={query ? "No payments match" : "No payments yet"}>
                {query ? "Try another search." : `Successful payments ${label === "all time" ? "" : `in the ${label} `}appear here.`}
              </EmptyState>
            ) : undefined
          }
        >
          {shown.map((order) => {
            const split = paymentSplit(order);
            const refunded = refundedTotal(refunds.get(order.id));
            return (
              <tr key={order.id}>
                <td className="type-body-s whitespace-nowrap">{order.payment_reference ?? "—"}</td>
                <td className="whitespace-nowrap">
                  <Link href={`/admin/orders/${order.id}`} className="focus-ring type-body-s-strong rounded-control hover:underline">
                    {orderReference(order.id)}
                  </Link>
                  <span className="type-caption block text-fg-secondary">
                    {people.get(order.vendor_id ?? "")?.name ?? "Unknown kitchen"}
                  </span>
                </td>
                <td className="type-body-s whitespace-nowrap">
                  {shortDateTime(paidAt(order))}
                  {order.payment_channel && (
                    <span className="type-caption block text-fg-secondary">{order.payment_channel}</span>
                  )}
                </td>
                <td className="type-body-s whitespace-nowrap">
                  {money(split.collected)}
                  {split.discount > 0 && <span className="type-caption block text-fg-secondary">−{money(split.discount)} coupon</span>}
                  {refunded > 0 && (
                    <span className="type-caption block text-fg-secondary">−{money(refunded)} refunded</span>
                  )}
                </td>
                <td className="type-body-s whitespace-nowrap">{split.cancelled ? "—" : money(split.commission)}</td>
                <td className="type-body-s whitespace-nowrap">{split.cancelled ? "—" : money(split.kitchenShare)}</td>
                <td className="type-body-s whitespace-nowrap">{money(split.delivery)}</td>
                <td>
                  {split.cancelled ? (
                    refunded >= split.collected ? (
                      <StatusBadge status="Refunded" label="Cancelled · refunded" />
                    ) : (
                      <StatusBadge status="Refund pending" label={refunded > 0 ? "Cancelled · partly refunded" : "Cancelled · not refunded"} />
                    )
                  ) : (
                    <StatusBadge status="Published" label="Paid" />
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Table
          label={`Checkouts not paid, ${label}`}
          head={["Order", "Customer", "Started", "Amount", "Payment"]}
          empty={
            shown.length === 0 ? (
              <EmptyState title={query ? "No checkouts match" : "No unfinished checkouts"} />
            ) : undefined
          }
        >
          {shown.map((order) => (
            <tr key={order.id}>
              <td className="whitespace-nowrap">
                <Link href={`/admin/orders/${order.id}`} className="focus-ring type-body-s-strong rounded-control hover:underline">
                  {orderReference(order.id)}
                </Link>
                <span className="type-caption block text-fg-secondary">
                  {people.get(order.vendor_id ?? "")?.name ?? "Unknown kitchen"}
                </span>
              </td>
              <td className="type-body-s">{people.get(order.user_id ?? "")?.name ?? "Unknown customer"}</td>
              <td className="type-body-s whitespace-nowrap">{shortDateTime(order.created_at)}</td>
              <td className="type-body-s whitespace-nowrap">{money(paymentSplit(order).collected)}</td>
              <td>
                {order.payment_status === "pending" ? (
                  <StatusBadge status="Pending review" label="Started, not finished" />
                ) : (
                  <StatusBadge status="Payment failed" label="Not paid" />
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Card className="flex flex-col gap-1 p-5">
        <h2 className="type-heading-s">About these figures</h2>
        <ul className="type-body-s flex list-disc flex-col gap-1 pl-5 text-fg-secondary">
          <li>Paystack pays each order in full into Bufer Feast's account.</li>
          <li>
            "Kitchens' share" covers every paid order in the period. Kitchens
            earn it once an order is delivered; what has been paid and is still
            owed is on the{" "}
            <Link href="/admin/payouts" className="focus-ring rounded-control font-semibold text-fg-action underline">
              Payouts
            </Link>{" "}
            page.
          </li>
          <li>The 10% commission rate is provisional. Paystack's fees aren't taken off yet.</li>
          <li>
            Refunds are sent in Paystack and recorded here by hand. They count
            in the period of the original payment, and a refund on an order
            that wasn't cancelled isn't taken off commission or kitchens'
            share.
          </li>
        </ul>
      </Card>
    </AdminPage>
  );
}
