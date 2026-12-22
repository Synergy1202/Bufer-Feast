import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { StatusBadge } from "@/components/ds/status-badge";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { hasOpenChangeRequest } from "@/lib/vendor-changes";
import { VENDOR_TYPES, vendorTypeLabel } from "../admin-data";
import {
  AdminPage,
  EmptyState,
  FilterSelect,
  SearchField,
  shortDateTime,
  Table,
  TabLinks,
} from "../admin-ui";
import {
  APPLICATION_COLUMNS,
  documentsSent,
  isPendingApplication,
  type VendorApplication,
  vendorBadge,
  vendorName,
} from "./application";

export const dynamic = "force-dynamic";

const TABS = {
  pending: "Pending",
  changes: "Changes requested",
  all: "All vendors",
} as const;
type Tab = keyof typeof TABS;

export default async function AdminVendorsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; type?: string; sort?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.tab && params.tab in TABS ? (params.tab as Tab) : "pending";
  const query = (params.q ?? "").trim().toLowerCase();
  const type = params.type && params.type in VENDOR_TYPES ? params.type : "";
  // Waiting applications are reviewed oldest first; the full list shows the newest first.
  const sort = params.sort === "newest" || params.sort === "oldest"
    ? params.sort
    : tab === "all" ? "newest" : "oldest";

  const client = adminClient();
  const { data, error } = await client
    .from("fernami_vendor_applications")
    .select(APPLICATION_COLUMNS)
    .order("submitted_at", { ascending: false });
  if (error) throw new Error(`Could not load vendor applications: ${error.message}`);
  const applications = (data ?? []) as unknown as VendorApplication[];

  const profiles = await client
    .from("profiles")
    .select("id, status")
    .in("id", applications.map((application) => application.user_id));
  if (profiles.error) throw new Error(profiles.error.message);
  const profileStatus = new Map(
    (profiles.data ?? []).map((profile) => [profile.id as string, profile.status as string | null]),
  );

  const pending = applications.filter(isPendingApplication);
  const changes = pending.filter(hasOpenChangeRequest);
  const inTab = tab === "pending" ? pending : tab === "changes" ? changes : applications;

  const shown = inTab
    .filter((application) => !type || (application.vendor_type ?? application.category) === type)
    .filter((application) => {
      if (!query) return true;
      return [
        application.business_name,
        application.full_legal_name,
        application.email,
        application.phone,
        application.location,
        application.public_area,
      ].some((value) => value?.toLowerCase().includes(query));
    })
    .sort((a, b) => {
      const difference =
        new Date(a.submitted_at ?? 0).getTime() - new Date(b.submitted_at ?? 0).getTime();
      return sort === "oldest" ? difference : -difference;
    });

  const counts: Record<Tab, number> = {
    pending: pending.length,
    changes: changes.length,
    all: applications.length,
  };
  const filtered = Boolean(query || type || params.sort);

  return (
    <AdminPage
      title="Vendor verification"
      meta={
        <TabLinks
          label="Vendor lists"
          tabs={(Object.keys(TABS) as Tab[]).map((key) => ({
            href: key === "pending" ? "/admin/vendors" : `/admin/vendors?tab=${key}`,
            label: `${TABS[key]} · ${counts[key]}`,
            current: key === tab,
          }))}
        />
      }
    >
      <form className="flex flex-wrap items-center gap-2" action="/admin/vendors">
        {tab !== "pending" && <input type="hidden" name="tab" value={tab} />}
        <SearchField
          label="Search vendors"
          placeholder="Vendor, owner, email or phone"
          defaultValue={params.q}
        />
        <FilterSelect
          name="type"
          label="Type"
          value={type}
          options={[
            { value: "", label: "Any" },
            ...Object.entries(VENDOR_TYPES).map(([value, label]) => ({ value, label })),
          ]}
        />
        <FilterSelect
          name="sort"
          label="Sort"
          value={params.sort === sort ? sort : ""}
          options={[
            { value: "", label: tab === "all" ? "Newest first" : "Oldest first" },
            { value: tab === "all" ? "oldest" : "newest", label: tab === "all" ? "Oldest first" : "Newest first" },
          ]}
        />
        <button type="submit" className={buttonClasses({ variant: "secondary", size: "m", className: "h-8" })}>
          Apply
        </button>
        {filtered && (
          <Link
            href={tab === "pending" ? "/admin/vendors" : `/admin/vendors?tab=${tab}`}
            className="focus-ring type-body-s-strong rounded-control px-2 text-fg-action hover:underline"
          >
            Clear
          </Link>
        )}
      </form>

      <Table
        label={TABS[tab]}
        head={["Vendor", "Type", "Area", "Submitted", "Documents", "Status"]}
        empty={
          shown.length === 0 ? (
            filtered ? (
              <EmptyState title="No vendors match">Try another search or clear the filters.</EmptyState>
            ) : tab === "pending" ? (
              <EmptyState title="No applications waiting">New vendor applications appear here.</EmptyState>
            ) : tab === "changes" ? (
              <EmptyState title="No open requests">Applications you ask to send new files appear here until the vendor does.</EmptyState>
            ) : (
              <EmptyState title="No vendors yet">Vendor applications appear here.</EmptyState>
            )
          ) : undefined
        }
      >
        {shown.map((application) => {
          const badge = vendorBadge(application, profileStatus.get(application.user_id));
          const resent =
            application.resubmitted_at &&
            new Date(application.resubmitted_at) > new Date(application.submitted_at ?? 0);
          return (
            <tr key={application.user_id} className="hover:bg-quiet">
              <td>
                <Link
                  href={`/admin/vendors/${application.user_id}`}
                  className="focus-ring type-body-s-strong rounded-control text-fg hover:underline"
                >
                  {vendorName(application)}
                </Link>
                <span className="type-caption block text-fg-secondary">
                  {application.full_legal_name || application.full_name || "Owner not given"}
                </span>
              </td>
              <td className="type-body-s">
                {vendorTypeLabel(application.vendor_type ?? application.category)}
              </td>
              <td className="type-body-s max-w-[220px]">
                {application.public_area || application.location || "—"}
              </td>
              <td className="type-body-s whitespace-nowrap">
                {shortDateTime(resent ? application.resubmitted_at : application.submitted_at) ?? "—"}
                {resent && (
                  <span className="type-caption block text-fg-secondary">Sent again</span>
                )}
              </td>
              <td className="type-body-s whitespace-nowrap">{documentsSent(application)} of 3</td>
              <td>
                <StatusBadge {...badge} />
              </td>
            </tr>
          );
        })}
      </Table>
    </AdminPage>
  );
}
