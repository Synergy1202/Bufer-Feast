import Link from "next/link";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { money } from "@/lib/format";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { loadKitchenBalances } from "@/lib/server/payouts";
import { refundDay } from "@/lib/server/refunds";
import { AdminPage, EmptyState, StatCard, Table } from "../admin-ui";

export const dynamic = "force-dynamic";

type Kitchen = { id: string; name: string; status: string | null; hasBank: boolean };

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const client = adminClient();
  const [{ balances, available }, profilesResult, applicationsResult] = await Promise.all([
    loadKitchenBalances(client),
    client.from("profiles").select("id, business_name, full_name, email, status").eq("role", "vendor"),
    client.from("fernami_vendor_applications").select("user_id, business_name, status, account_number"),
  ]);
  if (profilesResult.error) throw new Error(profilesResult.error.message);
  if (applicationsResult.error) throw new Error(applicationsResult.error.message);

  const applications = new Map(
    ((applicationsResult.data ?? []) as Record<string, string | null>[]).map((row) => [String(row.user_id), row]),
  );
  // Kitchens that were approved, or that have money on record.
  const kitchens: Kitchen[] = ((profilesResult.data ?? []) as Record<string, string | null>[])
    .filter((row) => {
      const status = applications.get(String(row.id))?.status;
      return status === "approved" || status === "active" || balances.has(String(row.id));
    })
    .map((row) => {
      const application = applications.get(String(row.id));
      return {
        id: String(row.id),
        name: row.business_name?.trim() || application?.business_name?.trim() || row.full_name || row.email || "Unnamed kitchen",
        status: row.status,
        hasBank: Boolean(application?.account_number),
      };
    });

  const rows = kitchens
    .map((kitchen) => ({ kitchen, balance: balances.get(kitchen.id) }))
    .sort((a, b) => (b.balance?.owed ?? 0) - (a.balance?.owed ?? 0) || a.kitchen.name.localeCompare(b.kitchen.name));
  const totals = rows.reduce(
    (sum, { balance }) => {
      sum.earned += balance?.earned ?? 0;
      sum.paid += balance?.paidOut ?? 0;
      sum.owed += Math.max(0, balance?.owed ?? 0);
      sum.inProgress += balance?.inProgress ?? 0;
      if ((balance?.owed ?? 0) > 0) sum.owedKitchens += 1;
      return sum;
    },
    { earned: 0, paid: 0, owed: 0, inProgress: 0, owedKitchens: 0 },
  );
  const missingBank = rows.filter(({ kitchen, balance }) => !kitchen.hasBank && (balance?.owed ?? 0) > 0);

  return (
    <AdminPage title="Kitchen payouts">
      <p className="type-body-s text-fg-secondary">
        What each kitchen has earned from delivered orders, what Bufer Feast
        has sent them and what is still owed, all time. Send transfers from
        Bufer Feast's bank, then record them here.
      </p>

      {!available && (
        <Alert tone="info" title="Payouts aren't switched on yet">
          Run the database update 202612190006_kitchen_payouts.sql. Until then,
          no payouts show and everything earned counts as owed.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Earned by kitchens" value={money(totals.earned)} note="Delivered orders, food less 10% commission" />
        <StatCard label="Paid out" value={money(totals.paid)} note="Transfers recorded here" />
        <StatCard
          label="Still owed"
          value={money(totals.owed)}
          note={totals.owedKitchens === 1 ? "To 1 kitchen" : `To ${totals.owedKitchens} kitchens`}
        />
        <StatCard label="Not yet earned" value={money(totals.inProgress)} note="Kitchens' share of accepted orders not delivered yet" />
      </div>

      {missingBank.length > 0 && (
        <Alert tone="warning" title={`${missingBank.length === 1 ? "1 kitchen is" : `${missingBank.length} kitchens are`} owed money but has no bank account on file`}>
          {missingBank.map(({ kitchen }) => kitchen.name).join(", ")}. Ask
          them for their bank details before sending a payout.
        </Alert>
      )}

      <Table
        label="Kitchens"
        head={["Kitchen", "Delivered orders", "Earned", "Paid out", "Owed", "Last payout"]}
        empty={
          rows.length === 0 ? (
            <EmptyState title="No approved kitchens yet">Kitchens appear here once they're approved.</EmptyState>
          ) : undefined
        }
      >
        {rows.map(({ kitchen, balance }) => (
          <tr key={kitchen.id}>
            <td>
              <Link
                href={`/admin/payouts/${kitchen.id}`}
                className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
              >
                {kitchen.name}
              </Link>
              {!kitchen.hasBank && <span className="type-caption block text-warning">No bank account on file</span>}
              {kitchen.status === "suspended" && <span className="type-caption block text-danger">Suspended</span>}
            </td>
            <td className="type-body-s">{balance?.delivered.length ?? 0}</td>
            <td className="type-body-s whitespace-nowrap">{money(balance?.earned ?? 0)}</td>
            <td className="type-body-s whitespace-nowrap">{money(balance?.paidOut ?? 0)}</td>
            <td className="whitespace-nowrap">
              {(balance?.owed ?? 0) > 0 ? (
                <StatusBadge status="Refund pending" label={`${money(balance?.owed ?? 0)} owed`} />
              ) : (balance?.earned ?? 0) > 0 ? (
                <StatusBadge status="Paid out" label="Paid up" />
              ) : (
                <span className="type-body-s text-fg-secondary">—</span>
              )}
            </td>
            <td className="type-body-s whitespace-nowrap">
              {balance?.lastPayout ? (
                <>
                  {refundDay(balance.lastPayout.paid_on)}
                  <span className="type-caption block text-fg-secondary">{money(balance.lastPayout.amount)}</span>
                </>
              ) : (
                "—"
              )}
            </td>
          </tr>
        ))}
      </Table>

      <Card className="flex flex-col gap-1 p-5">
        <h2 className="type-heading-s">How this is worked out</h2>
        <ul className="type-body-s flex list-disc flex-col gap-1 pl-5 text-fg-secondary">
          <li>A kitchen earns its share once an order is delivered: the food total less the provisional 10% commission. Delivery fees aren't theirs.</li>
          <li>This matches what kitchens see on their own Earnings page.</li>
          <li>
            Refunds customers got on delivered orders aren't taken off what a
            kitchen is owed, because who pays for them hasn't been decided.
            Each kitchen's page lists them.
          </li>
          <li>A payout can't be more than the kitchen is owed.</li>
        </ul>
      </Card>
    </AdminPage>
  );
}
