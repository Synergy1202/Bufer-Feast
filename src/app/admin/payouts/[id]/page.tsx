import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { commissionOn, kitchenShareOf } from "@/lib/earnings";
import { money } from "@/lib/format";
import { deliveryWhen, orderReference } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadKitchenBalances } from "@/lib/server/payouts";
import { refundDay, refundedTotal } from "@/lib/server/refunds";
import { loadPeople } from "../../admin-data";
import { AdminPage, EmptyState, masked, StatCard, shortDateTime, Table } from "../../admin-ui";
import { AccountNumber } from "./bank-account";
import { RecordPayout } from "./record-payout";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminKitchenPayoutsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const client = adminClient();
  const [profileResult, applicationResult, { balances, available }] = await Promise.all([
    client.from("profiles").select("id, business_name, full_name, email, phone, role, status").eq("id", id).maybeSingle(),
    client
      .from("fernami_vendor_applications")
      .select("business_name, full_name, full_legal_name, bank_name, account_number, account_name")
      .eq("user_id", id)
      .maybeSingle(),
    loadKitchenBalances(client, id),
  ]);
  if (profileResult.error) throw new Error(profileResult.error.message);
  if (applicationResult.error) throw new Error(applicationResult.error.message);
  const profile = profileResult.data as Record<string, string | null> | null;
  if (profile?.role !== "vendor") notFound();
  const application = applicationResult.data as Record<string, string | null> | null;

  const name = profile.business_name?.trim() || application?.business_name?.trim() || profile.full_name || "Unnamed kitchen";
  const balance = balances.get(id);
  const earned = balance?.earned ?? 0;
  const paidOut = balance?.paidOut ?? 0;
  const owed = balance?.owed ?? 0;
  const payouts = balance?.payouts ?? [];
  const delivered = balance?.delivered ?? [];
  const admins = await loadPeople(payouts.map((payout) => payout.recorded_by));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

  return (
    <AdminPage
      title={name}
      back={{ href: "/admin/payouts", label: "Kitchen payouts" }}
      meta={
        owed > 0 ? (
          <StatusBadge status="Refund pending" label={`${money(owed)} owed`} />
        ) : earned > 0 ? (
          <StatusBadge status="Paid out" label="Paid up" />
        ) : undefined
      }
    >
      {!available && (
        <Alert tone="info" title="Payouts aren't switched on yet">
          Run the database update 202612190006_kitchen_payouts.sql to record payouts.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Earned"
          value={money(earned)}
          note={`${delivered.length} delivered ${delivered.length === 1 ? "order" : "orders"}`}
        />
        <StatCard
          label="Paid out"
          value={money(paidOut)}
          note={`${payouts.length} ${payouts.length === 1 ? "payout" : "payouts"}`}
        />
        <StatCard label="Still owed" value={money(Math.max(0, owed))} note="Earned less paid out" />
        <StatCard
          label="Not yet earned"
          value={money(balance?.inProgress ?? 0)}
          note={`Their share of ${balance?.inProgressCount ?? 0} accepted, not delivered`}
        />
      </div>

      {(balance?.refundsOnDelivered ?? 0) > 0 && (
        <Alert tone="warning" title={`Customers were refunded ${money(balance?.refundsOnDelivered ?? 0)} on this kitchen's delivered orders`}>
          That isn't taken off what the kitchen is owed, because who pays for
          refunds hasn't been decided. Agree it with the kitchen before you pay
          less. The orders are marked below.
        </Alert>
      )}

      {/* Wide screens: tables left, paying right. Narrower: paying first. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-5 xl:col-start-1 xl:row-start-1">
          <Table
            label="Payouts"
            head={["Sent on", "Amount", "Bank reference", "Recorded by"]}
            empty={
              payouts.length === 0 ? (
                <EmptyState title="No payouts recorded yet">Transfers you record appear here and on the kitchen's Earnings page.</EmptyState>
              ) : undefined
            }
          >
            {payouts.map((payout) => (
              <tr key={payout.id}>
                <td className="type-body-s whitespace-nowrap">{refundDay(payout.paid_on)}</td>
                <td className="type-body-s-strong whitespace-nowrap">{money(payout.amount)}</td>
                <td className="type-body-s">
                  {payout.bank_reference ?? "—"}
                  {payout.note && <span className="type-caption block text-fg-secondary">{payout.note}</span>}
                </td>
                <td className="type-body-s">
                  {admins.get(payout.recorded_by)?.name ?? "An admin"}
                  <span className="type-caption block text-fg-secondary">{shortDateTime(payout.created_at)}</span>
                </td>
              </tr>
            ))}
          </Table>

          <Table
            label="Delivered orders"
            head={["Order", "Delivered for", "Food", "Commission", "Kitchen's share"]}
            empty={delivered.length === 0 ? <EmptyState title="No delivered orders yet" /> : undefined}
          >
            {delivered.map((order) => {
              const food = Number(order.total_price ?? 0);
              const refunded = refundedTotal(balance?.refunds.get(order.id));
              return (
                <tr key={order.id}>
                  <td className="whitespace-nowrap">
                    <Link href={`/admin/orders/${order.id}`} className="focus-ring type-body-s-strong rounded-control hover:underline">
                      {orderReference(order.id)}
                    </Link>
                    {refunded > 0 && (
                      <span className="type-caption block text-warning">Customer refunded {money(refunded)}</span>
                    )}
                  </td>
                  <td className="type-body-s whitespace-nowrap">{deliveryWhen(order.scheduled_time, null) || "—"}</td>
                  <td className="type-body-s whitespace-nowrap">{money(food)}</td>
                  <td className="type-body-s whitespace-nowrap">−{money(commissionOn(food))}</td>
                  <td className="type-body-s-strong whitespace-nowrap">{money(kitchenShareOf(food))}</td>
                </tr>
              );
            })}
          </Table>
        </div>

        <div className="order-first grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:gap-5 xl:order-none xl:col-start-2 xl:row-start-1 xl:grid-cols-1">
          <Card className="flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="type-heading-s">Pay to</h2>
              <Link
                href={`/admin/vendors/${id}`}
                className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
              >
                Kitchen profile
              </Link>
            </div>
            {application?.account_number ? (
              <dl className="flex flex-col">
                <Detail label="Bank">{application.bank_name || "Not given"}</Detail>
                <Detail label="Account name">{application.account_name || "Not given"}</Detail>
                <Detail label="Account number">
                  <AccountNumber vendorId={id} masked={masked(application.account_number) ?? "••••"} />
                </Detail>
              </dl>
            ) : (
              <Alert tone="warning" title="No bank account on file">
                Ask the kitchen for their bank details before sending a payout.
              </Alert>
            )}
            <p className="type-caption text-fg-secondary">
              From the kitchen's application. Showing the full number is
              logged. Check the account name matches the kitchen before you
              send money.
            </p>
          </Card>

          {available && <RecordPayout vendorId={id} owed={Math.max(0, owed)} today={today} />}
        </div>
      </div>
    </AdminPage>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-line border-t py-2.5 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-s-strong text-fg sm:text-right">{children}</dd>
    </div>
  );
}
