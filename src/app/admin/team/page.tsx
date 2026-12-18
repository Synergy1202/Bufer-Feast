import { Download } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { requireAdmin } from "@/lib/server/auth";
import {
  AdminPage,
  EmptyState,
  FilterSelect,
  SearchField,
  shortDateTime,
  shortDay,
  Table,
  TabLinks,
} from "../admin-ui";
import {
  ACTIVITY_PERIODS,
  ACTIVITY_TYPES,
  type ActivityPeriod,
  type ActivityType,
  filterQuery,
  loadActivity,
  loadAdmins,
  readFilters,
} from "./activity";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 200;

export default async function AdminTeamPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const me = await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "admins" ? "admins" : "activity";
  const filters = readFilters(params);
  const admins = await loadAdmins();

  return (
    <AdminPage
      title="Team and activity"
      meta={
        <TabLinks
          label="Team views"
          tabs={[
            { href: "/admin/team", label: "Activity log", current: tab === "activity" },
            { href: "/admin/team?tab=admins", label: `Admins · ${admins.length}`, current: tab === "admins" },
          ]}
        />
      }
    >
      {tab === "activity" ? (
        <ActivityLog filters={filters} admins={admins.map(({ id, name }) => ({ id, name }))} />
      ) : (
        <Admins admins={admins} me={me.id} />
      )}
    </AdminPage>
  );
}

async function ActivityLog({
  filters,
  admins,
}: {
  filters: ReturnType<typeof readFilters>;
  admins: { id: string; name: string }[];
}) {
  const { entries, more } = await loadActivity(filters, PAGE_SIZE);
  const query = filterQuery(filters);
  const filtered = Boolean(filters.admin || filters.type || filters.q || filters.period !== "30d");

  return (
    <>
      <p className="type-body-s text-fg-secondary">
        Everything admins have done in Bufer Feast, newest first: decisions,
        refunds and payouts recorded, private details viewed and files
        downloaded. Entries can't be edited or deleted from the app.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2" action="/admin/team">
          <FilterSelect
            name="period"
            label="When"
            value={filters.period === "30d" ? "" : filters.period}
            options={(Object.keys(ACTIVITY_PERIODS) as ActivityPeriod[]).map((key) => ({
              value: key === "30d" ? "" : key,
              label: ACTIVITY_PERIODS[key].label,
            }))}
          />
          <FilterSelect
            name="admin"
            label="Admin"
            value={filters.admin}
            options={[{ value: "", label: "Anyone" }, ...admins.map((admin) => ({ value: admin.id, label: admin.name }))]}
          />
          <FilterSelect
            name="type"
            label="Type"
            value={filters.type}
            options={[
              { value: "", label: "Everything" },
              ...(Object.keys(ACTIVITY_TYPES) as ActivityType[]).map((key) => ({
                value: key,
                label: ACTIVITY_TYPES[key].label,
              })),
            ]}
          />
          <SearchField label="Search the log" placeholder="Name, order or note" defaultValue={filters.q} />
          <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
            Apply
          </button>
          {filtered && (
            <Link
              href="/admin/team"
              className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline"
            >
              Clear
            </Link>
          )}
        </form>
        <a
          href={`/admin/team/export${query ? `?${query}` : ""}`}
          className={buttonClasses({ variant: "secondary", size: "m" })}
        >
          <Download size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          Export CSV
        </a>
      </div>

      <Table
        label="Admin activity"
        head={["When", "Admin", "What happened"]}
        empty={
          entries.length === 0 ? (
            <EmptyState title={filtered ? "Nothing matches" : "No admin activity in the last 30 days"}>
              {filtered ? "Try a longer period or fewer filters." : "Try All time."}
            </EmptyState>
          ) : undefined
        }
      >
        {entries.map((entry) => (
          <tr key={entry.id}>
            <td className="type-body-s whitespace-nowrap">
              {shortDateTime(entry.at)}
              <span className="type-caption block text-fg-secondary">{entry.typeLabel}</span>
            </td>
            <td className="type-body-s whitespace-nowrap">{entry.adminName}</td>
            <td className="max-w-[460px]">
              {entry.href ? (
                <Link href={entry.href} className="focus-ring type-body-s-strong rounded-control text-fg hover:underline">
                  {entry.text}
                </Link>
              ) : (
                <span className="type-body-s-strong text-fg">{entry.text}</span>
              )}
              {entry.detail && (
                <span className="type-caption line-clamp-3 block whitespace-pre-line text-fg-secondary">{entry.detail}</span>
              )}
            </td>
          </tr>
        ))}
      </Table>
      {more && (
        <p className="type-caption text-fg-secondary">
          Showing the newest {PAGE_SIZE}. Narrow the filters to see older
          entries, or export the CSV for everything that matches.
        </p>
      )}
    </>
  );
}

function Admins({ admins, me }: { admins: Awaited<ReturnType<typeof loadAdmins>>; me: string }) {
  return (
    <>
      <Table
        label="Admins"
        head={["Admin", "Status", "Admin since", "Last action", "Actions, last 30 days"]}
        empty={admins.length === 0 ? <EmptyState title="No admin accounts" /> : undefined}
      >
        {admins.map((admin) => (
          <tr key={admin.id}>
            <td>
              <span className="type-body-s-strong text-fg">
                {admin.name}
                {admin.id === me && <span className="type-caption font-normal text-fg-secondary"> (you)</span>}
              </span>
              {admin.email && <span className="type-caption block text-fg-secondary">{admin.email}</span>}
            </td>
            <td>
              {admin.status === "active" ? (
                <StatusBadge status="Verified" label="Active" />
              ) : (
                <StatusBadge status="Suspended" label={admin.status ? `No access · ${admin.status}` : "No access"} />
              )}
            </td>
            <td className="type-body-s whitespace-nowrap">{shortDay(admin.joined) ?? "—"}</td>
            <td className="type-body-s whitespace-nowrap">{admin.lastAction ? shortDateTime(admin.lastAction) : "Nothing yet"}</td>
            <td className="type-body-s whitespace-nowrap">
              {admin.actions30d > 0 ? (
                <Link
                  href={`/admin/team?admin=${admin.id}`}
                  className="focus-ring rounded-control font-semibold text-fg-action hover:underline"
                >
                  {admin.actions30d} · see them
                </Link>
              ) : (
                "0"
              )}
            </td>
          </tr>
        ))}
      </Table>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <Card className="flex flex-col gap-2 p-5">
          <h2 className="type-heading-s">How admin access works</h2>
          <ul className="type-body-s flex list-disc flex-col gap-1.5 pl-5 text-fg-secondary">
            <li>An admin is an account whose profile has the role "admin" and the status "active", with a confirmed email. Both are checked on the server for every admin page and action.</li>
            <li>Every admin has the same access. There are no separate roles for support, finance or operations yet.</li>
            <li>Vendors' ID and CAC documents are kept private. Each time an admin opens one, or shows a kitchen's full bank account number, it's logged.</li>
            <li>No money moves from the app. Refunds are sent in Paystack and payouts from Bufer Feast's bank, then recorded here.</li>
          </ul>
        </Card>
        <Card className="flex flex-col gap-2 p-5">
          <h2 className="type-heading-s">Adding or removing an admin</h2>
          <p className="type-body-s text-fg-secondary">
            This is done in the Supabase dashboard, not in the app, so no admin
            can give themselves or anyone else more access from here. In the
            profiles table, set the person's role to "admin" and status to
            "active" to add them; set the status to "suspended" to remove their
            access straight away.
          </p>
          <p className="type-body-s text-fg-secondary">
            Not built yet: two-step sign-in codes for admins and separate
            roles. Both need Supabase and a decision from the project owner.
          </p>
        </Card>
      </div>
    </>
  );
}
