import { FileText, Landmark } from "lucide-react";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { adminClient } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import {
  CHANGE_ITEMS,
  changeItems,
  hasOpenChangeRequest,
} from "@/lib/vendor-changes";
import { loadPeople, vendorTypeLabel } from "../../admin-data";
import { AdminPage, masked, shortDateTime } from "../../admin-ui";
import {
  APPLICATION_COLUMNS,
  isPendingApplication,
  type VendorApplication,
  vendorBadge,
  vendorName,
} from "../application";
import { VendorDecisions } from "./vendor-decisions";

export const dynamic = "force-dynamic";

const ID_TYPES: Record<string, string> = {
  national_id: "National ID",
  drivers_license: "Driver's licence",
  international_passport: "International passport",
};

const AUDIT_LABELS: Record<string, string> = {
  vendor_approved: "Approved the application",
  vendor_rejected: "Rejected the application",
  vendor_suspended: "Suspended the vendor",
  vendor_reinstated: "Reinstated the vendor",
  vendor_changes_requested: "Asked for changes",
  vendor_document_viewed: "Opened a document",
};

type AuditRow = {
  action: string;
  notes: string | null;
  metadata: Record<string, unknown> | null;
  admin_user_id: string | null;
  created_at: string;
};

export default async function AdminVendorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const client = adminClient();
  const [applicationResult, profileResult, auditResult] = await Promise.all([
    client
      .from("fernami_vendor_applications")
      .select(APPLICATION_COLUMNS)
      .eq("user_id", id)
      .maybeSingle(),
    client
      .from("profiles")
      .select("status, opening_hours, delivery_radius_km, is_open, location")
      .eq("id", id)
      .maybeSingle(),
    client
      .from("admin_audit_logs")
      .select("action, notes, metadata, admin_user_id, created_at")
      .eq("target_application_user_id", id)
      .order("created_at", { ascending: true }),
  ]);
  if (applicationResult.error) throw new Error(applicationResult.error.message);
  if (auditResult.error) throw new Error(auditResult.error.message);
  const application = applicationResult.data as unknown as VendorApplication | null;
  if (!application) notFound();

  const profile = profileResult.data as Record<string, unknown> | null;
  const profileStatus = (profile?.status as string | null) ?? null;
  const audit = (auditResult.data ?? []) as unknown as AuditRow[];
  const admins = await loadPeople(audit.map((row) => row.admin_user_id));

  const name = vendorName(application);
  const badge = vendorBadge(application, profileStatus);
  const openRequest = hasOpenChangeRequest(application);
  const pending = isPendingApplication(application);
  const stage = pending
    ? openRequest
      ? "waiting"
      : "pending"
    : badge.status === "Suspended"
      ? "suspended"
      : badge.status === "Verified"
        ? "approved"
        : "closed";

  const owner = application.full_legal_name || application.full_name;
  const accountMatch = nameMatch(application.account_name, [owner, application.business_name]);
  const documentLink = (type: "identity" | "cac") =>
    `/admin/vendors/document?user_id=${encodeURIComponent(id)}&type=${type}`;
  const requested = changeItems(application.changes_requested_items);
  const docBadge = (item: "id_document" | "cac_document", present: boolean) =>
    !present ? (
      <StatusBadge status="Not added" />
    ) : openRequest && requested.includes(item) ? (
      <StatusBadge status="Changes requested" />
    ) : pending ? (
      <StatusBadge status="Pending review" />
    ) : null;

  const history = [
    ...(application.submitted_at
      ? [{ at: application.submitted_at, text: "Application submitted by the vendor", detail: null }]
      : []),
    ...(application.resubmitted_at
      ? [{ at: application.resubmitted_at, text: "Vendor sent new files", detail: null }]
      : []),
    ...audit.map((row) => ({
      at: row.created_at,
      text: `${admins.get(row.admin_user_id ?? "")?.name ?? "An admin"}: ${(AUDIT_LABELS[row.action] ?? row.action.replace(/_/g, " ")).toLowerCase()}`,
      detail:
        row.action === "vendor_document_viewed"
          ? row.notes
          : row.action === "vendor_changes_requested"
            ? [
                changeItems((row.metadata as { items?: unknown } | null)?.items)
                  .map((item) => CHANGE_ITEMS[item].label)
                  .join(", "),
                row.notes,
              ]
                .filter(Boolean)
                .join(" · ")
            : row.notes,
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  return (
    <AdminPage
      title={name}
      back={{ href: pending ? "/admin/vendors" : "/admin/vendors?tab=all", label: "Vendors" }}
      meta={<StatusBadge {...badge} />}
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
        <div className="flex flex-col gap-4 lg:gap-5">
          {openRequest && (
            <Alert
              tone="warning"
              title={["Changes requested", shortDateTime(application.changes_requested_at)]
                .filter(Boolean)
                .join(" · ")}
            >
              <p className="type-body-s-strong text-fg">
                {requested.map((item) => CHANGE_ITEMS[item].label).join(", ")}
              </p>
              <p>{application.changes_requested_note}</p>
            </Alert>
          )}
          {application.rejection_reason && application.status === "rejected" && (
            <Alert tone="danger" title="Rejection reason">
              {application.rejection_reason}
            </Alert>
          )}
          {application.suspension_reason && badge.status === "Suspended" && (
            <Alert tone="danger" title="Suspension reason">
              {application.suspension_reason}
            </Alert>
          )}

          <Card className="flex flex-col gap-3 p-5">
            <h2 className="type-heading-s">Business details</h2>
            <dl className="flex flex-col">
              <Detail label="Owner">{owner || "Not given"}</Detail>
              <Detail label="Vendor type">
                {vendorTypeLabel(application.vendor_type ?? application.category)}
              </Detail>
              <Detail label="Email">{application.email || "Not given"}</Detail>
              <Detail label="Phone">{application.phone || "Not given"}</Detail>
              <Detail label="Kitchen">
                {application.location || application.public_area || "Not given"}
              </Detail>
              {typeof profile?.opening_hours === "string" && profile.opening_hours && (
                <Detail label="Hours">{profile.opening_hours}</Detail>
              )}
              {profile?.delivery_radius_km != null && (
                <Detail label="Delivers within">{`${profile.delivery_radius_km} km`}</Detail>
              )}
            </dl>
          </Card>

          <Card className="flex flex-col gap-1 p-5">
            <h2 className="type-heading-s">Documents</h2>
            <p className="type-caption text-fg-secondary">
              Documents open through private links that expire after 5
              minutes. Every view is logged.
            </p>
            <ul className="mt-2 flex flex-col">
              <DocumentRow
                title={`Valid ID${application.id_proof_type ? ` · ${ID_TYPES[application.id_proof_type] ?? application.id_proof_type}` : ""}`}
                detail={
                  application.id_proof_number
                    ? `ID number ${masked(application.id_proof_number)}`
                    : "No ID number given"
                }
                badge={docBadge("id_document", Boolean(application.id_document_url))}
                href={application.id_document_url ? documentLink("identity") : null}
              />
              <DocumentRow
                title="CAC certificate"
                detail={
                  application.cac_number
                    ? `Registration number ${application.cac_number}`
                    : "No registration number given"
                }
                badge={docBadge("cac_document", Boolean(application.cac_document_url))}
                href={application.cac_document_url ? documentLink("cac") : null}
              />
              <DocumentRow
                icon="bank"
                title="Bank account"
                detail={
                  application.account_number
                    ? [
                        application.bank_name,
                        masked(application.account_number),
                        application.account_name,
                      ]
                        .filter(Boolean)
                        .join(" · ")
                    : "No bank account given"
                }
                note={
                  application.account_name
                    ? accountMatch
                      ? `Account name matches the ${accountMatch}`
                      : "Account name doesn't match the owner or business name"
                    : null
                }
                noteTone={accountMatch ? "success" : "warning"}
                badge={application.account_number ? null : <StatusBadge status="Not added" />}
              />
            </ul>
          </Card>
        </div>

        <div className="flex flex-col gap-4 lg:gap-5">
          <VendorDecisions
            userId={id}
            name={name}
            stage={stage}
            changeOptions={Object.entries(CHANGE_ITEMS).map(([value, item]) => ({
              value,
              label: item.label,
            }))}
          />

          <Card className="flex flex-col gap-2 p-5">
            <h2 className="type-heading-s">Action history</h2>
            {history.length === 0 ? (
              <p className="type-body-s text-fg-secondary">Nothing recorded yet.</p>
            ) : (
              <ol className="flex flex-col">
                {history.map((event, index) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: events can share a time
                    key={index}
                    className="grid grid-cols-[92px_1fr] gap-3 border-line border-t py-2.5 first:border-t-0"
                  >
                    <span className="type-caption text-fg-secondary">
                      {shortDateTime(event.at)}
                    </span>
                    <span className="type-body-s text-fg">
                      {event.text}
                      {event.detail && (
                        <span className="type-caption block text-fg-secondary">
                          {event.detail}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className="type-caption text-fg-secondary">
              Admin decisions and document views are logged with the time.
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

function DocumentRow({
  icon = "file",
  title,
  detail,
  note,
  noteTone,
  badge,
  href,
}: {
  icon?: "file" | "bank";
  title: string;
  detail: string;
  note?: string | null;
  noteTone?: "success" | "warning";
  badge: ReactNode;
  href?: string | null;
}) {
  const Icon = icon === "bank" ? Landmark : FileText;
  return (
    <li className="flex flex-wrap items-start gap-3 border-line border-t py-3.5 first:border-t-0">
      <Icon
        size={20}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className="mt-0.5 shrink-0 text-fg-secondary"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-body-m-strong text-fg">{title}</span>
        <span className="type-body-s text-fg-secondary">{detail}</span>
        {note && (
          <span
            className={
              noteTone === "success"
                ? "type-caption text-success"
                : "type-caption text-warning"
            }
          >
            {note}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {badge}
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline"
          >
            View<span className="sr-only"> {title} (opens in a new tab)</span>
          </a>
        )}
      </div>
    </li>
  );
}

/** Which of the given names the bank account name matches, if any. */
function nameMatch(
  accountName: string | null,
  [owner, business]: (string | null | undefined)[],
) {
  // Same words in any order: "Nwosu Ada" matches "Ada Nwosu".
  const clean = (value: string | null | undefined) =>
    (value ?? "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(" ");
  const account = clean(accountName);
  if (!account) return null;
  if (owner && clean(owner) === account) return "owner";
  if (business && clean(business) === account) return "business name";
  return null;
}
