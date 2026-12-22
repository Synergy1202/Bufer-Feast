import { ShieldAlert, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { Alert } from "@/components/ds/alert";
import { dateTime, SUPPORT_EMAIL, whatsappLink } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { verifiedCustomer } from "@/lib/server/auth";
import {
  CHANGE_ITEMS,
  changeItems,
  hasOpenChangeRequest,
} from "@/lib/vendor-changes";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import { ChangesForm } from "./changes-form";
import { reapplyVendor } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Vendor application" };

type ProfileRecord = {
  email: string | null;
  business_name: string | null;
  role: string | null;
  status: string | null;
  rejection_reason: string | null;
  suspension_reason: string | null;
};

type ApplicationRecord = {
  business_name: string | null;
  status: string | null;
  rejection_reason: string | null;
  suspension_reason: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  account_number: string | null;
  resubmitted_at?: string | null;
  changes_requested_at?: string | null;
  changes_requested_note?: string | null;
  changes_requested_items?: string[] | null;
  reapplication_count?: number | null;
  reapplication_allowed?: boolean | null;
  next_reapplication_at?: string | null;
};

export default async function VendorPendingPage({ searchParams }: { searchParams?: Promise<{ error?: string; submitted?: string }> }) {
  const params = searchParams ? await searchParams : {};
  const customer = await verifiedCustomer();
  if (!customer) redirect("/login");

  const admin = adminClient();
  const { data: profileData, error: profileError } = await admin
    .from("profiles")
    .select("email, business_name, role, status, rejection_reason, suspension_reason")
    .eq("id", customer.id)
    .maybeSingle();
  if (profileError) {
    throw new Error(`Could not load vendor profile: ${profileError.message}`);
  }
  const profile = profileData as ProfileRecord | null;
  if (profile?.role !== "vendor") redirect("/");
  if (isApprovedVendorStatus(profile.status)) redirect("/vendor/dashboard");

  const { data: applicationData, error: applicationError } = await admin
    .from("fernami_vendor_applications")
    // "*" rather than a column list so this page still works before the
    // change-request columns exist (supabase/migrations/202612140001_…).
    .select("*")
    .eq("user_id", customer.id)
    .maybeSingle();
  if (applicationError) {
    throw new Error(`Could not load vendor application: ${applicationError.message}`);
  }
  const application = applicationData as ApplicationRecord | null;

  const status = profile.status || application?.status || "pending";
  const rejectionReason = application?.rejection_reason || profile.rejection_reason || "";
  const suspensionReason = application?.suspension_reason || profile.suspension_reason || "";
  const state =
    status === "suspended" || suspensionReason
      ? "suspended"
      : status === "rejected" || rejectionReason
        ? "rejected"
        : "review";
  const maxResubmissions = Number.isInteger(Number(process.env.VENDOR_MAX_RESUBMISSIONS)) && Number(process.env.VENDOR_MAX_RESUBMISSIONS) >= 0
    ? Number(process.env.VENDOR_MAX_RESUBMISSIONS)
    : 2;
  const cooldownDays = Number.isInteger(Number(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS)) && Number(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS) >= 0
    ? Number(process.env.VENDOR_REAPPLICATION_COOLDOWN_DAYS)
    : 7;
  const reapplicationCount = application?.reapplication_count || 0;
  const nextReapplicationAt = application?.next_reapplication_at || (application?.reviewed_at
    ? new Date(new Date(application.reviewed_at).getTime() + cooldownDays * 86400000).toISOString()
    : null);
  const reapplicationAvailable = state === "rejected" && reapplicationCount < maxResubmissions &&
    (!nextReapplicationAt || Date.now() >= new Date(nextReapplicationAt).getTime());

  const name = profile.business_name || application?.business_name || "Your kitchen";
  const support = whatsappLink(
    `Hello Bufer Feast, I'm asking about the vendor application for ${name}.`,
  );

  if (state === "review" && hasOpenChangeRequest(application)) {
    const items = changeItems(application?.changes_requested_items);
    const count = items.length;
    const unchanged = [
      "Business details",
      "kitchen location",
      ...(Object.keys(CHANGE_ITEMS) as (keyof typeof CHANGE_ITEMS)[])
        .filter((item) => !items.includes(item))
        .map((item) => CHANGE_ITEMS[item].label),
      ...(application?.account_number ? ["bank account"] : []),
    ];

    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 py-6 md:py-10">
        <h1 className="type-heading-l text-fg">Application needs changes</h1>

        <Alert
          tone="warning"
          title={`Our team asked for ${count} change${count === 1 ? "" : "s"}`}
        >
          “{application?.changes_requested_note}”
          {application?.changes_requested_at && (
            <span className="text-fg-secondary">
              {" "}
              — Bufer Feast review team, {dateTime(application.changes_requested_at)}
            </span>
          )}
        </Alert>

        <ChangesForm items={items} unchanged={unchanged} />

        <p className="type-body-s text-fg-secondary">
          Questions?{" "}
          <a href={support} target="_blank" rel="noopener noreferrer" className="focus-ring rounded-sm font-semibold text-fg-action underline">
            Message support on WhatsApp
          </a>
        </p>
      </div>
    );
  }

  if (state === "review") {
    // The review is one decision on the whole application, so every part
    // shows the same status; only the terms (accepted to submit) differ.
    const parts: { label: string; badge: ReactNode }[] = [
      { label: "Business details", badge: <StatusBadge status="Pending review" /> },
      { label: "Kitchen location", badge: <StatusBadge status="Pending review" /> },
      { label: "Valid ID", badge: <StatusBadge status="Pending review" /> },
      { label: "CAC certificate", badge: <StatusBadge status="Pending review" /> },
      {
        label: "Bank account",
        badge: application?.account_number ? (
          <StatusBadge status="Pending review" />
        ) : (
          <StatusBadge status="Not added" />
        ),
      },
      { label: "Commission terms", badge: <StatusBadge status="Verified" label="Accepted" /> },
    ];

    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 py-6 md:py-10">
        <h1 className="type-heading-l text-fg">Application submitted</h1>

        <Card className="flex flex-col gap-3 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="type-heading-m text-fg">We're reviewing {name}</h2>
            <StatusBadge status="Pending review" />
          </div>
          <p className="type-body-m text-fg-secondary">
            {application?.submitted_at ? `Submitted ${dateTime(application.submitted_at)}. ` : ""}
            {application?.resubmitted_at ? `New files sent ${dateTime(application.resubmitted_at)}. ` : ""}
            Our team checks your ID, CAC certificate, bank account name and
            kitchen location.
          </p>
          <ul className="flex flex-col">
            {parts.map((part) => (
              <li key={part.label} className="flex items-center justify-between gap-3 border-line border-t py-3.5">
                <span className="type-body-m text-fg">{part.label}</span>
                {part.badge}
              </li>
            ))}
          </ul>
        </Card>

        <Alert tone="info" title="While you wait">
          There's nothing you need to do. We'll update this page when there's
          a decision, and once you're approved your dashboard opens so you
          can add dishes.
        </Alert>

        <div className="flex flex-wrap gap-2">
          <a href={support} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary", size: "m" })}>
            Contact support
          </a>
          <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonClasses({ variant: "ghost", size: "m" })}>
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-6 md:py-10">
      <div className="flex flex-col gap-2">
        <StatusBadge
          status={state === "rejected" ? "Rejected" : "Suspended"}
          label={state === "rejected" ? "Not approved" : "Suspended"}
        />
        <h1 className="type-heading-l text-fg">
          {state === "rejected"
            ? "Your application wasn't approved"
            : "Your vendor account is suspended"}
        </h1>
        <p className="type-body-m text-fg-secondary">{name}</p>
      </div>

      {state === "rejected" && (
        <Reason icon={<TriangleAlert size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />} title="Reason">
          {rejectionReason || "No reason was recorded."}
          <span className="mt-2 block text-fg-secondary">
            If you can fix this, contact support and we'll tell you how to
            apply again.
          </span>
        </Reason>
      )}

      {state === "rejected" && (
        <Card className="flex flex-col gap-3 md:p-5">
          <h2 className="type-heading-m text-fg">Reapply for vendor approval</h2>
          {params.error && <Alert tone="warning" title="Unable to reapply">{params.error}</Alert>}
          {params.submitted === "1" && <Alert tone="success" title="Application resubmitted">Your application has been returned to the review queue.</Alert>}
          {reapplicationAvailable ? (
            <>
              <p className="type-body-m text-fg-secondary">You have used {reapplicationCount} of {maxResubmissions} permitted reapplications. Submitting again will return your existing application to review.</p>
              <form action={reapplyVendor}>
                <button type="submit" className={buttonClasses({ variant: "primary", size: "m" })}>Resubmit application</button>
              </form>
            </>
          ) : nextReapplicationAt && reapplicationCount < maxResubmissions ? (
            <p className="type-body-m text-fg-secondary">You may reapply after {new Date(nextReapplicationAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })} (Nigeria time).</p>
          ) : (
            <p className="type-body-m text-fg-secondary">The reapplication limit for this account has been reached. Please contact support if you need help.</p>
          )}
        </Card>
      )}
      {state === "suspended" && (
        <Reason icon={<ShieldAlert size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />} title="Reason">
          {suspensionReason || "No reason was recorded."}
          <span className="mt-2 block text-fg-secondary">
            Customers can't see your kitchen while it's suspended. Contact
            support to resolve this.
          </span>
        </Reason>
      )}

      <Card className="flex flex-col gap-1 md:p-5">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Detail label="Account email" value={profile.email || customer.email || "Not provided"} />
          <Detail label="Sent" value={application?.submitted_at ? dateTime(application.submitted_at) : "Not recorded"} />
          {application?.reviewed_at && <Detail label="Reviewed" value={dateTime(application.reviewed_at)} />}
        </dl>
      </Card>

      <div className="flex flex-wrap gap-2">
        <a href={support} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "primary", size: "m" })}>
          Message support on WhatsApp
        </a>
        <a href={`mailto:${SUPPORT_EMAIL}`} className={buttonClasses({ variant: "ghost", size: "m" })}>
          {SUPPORT_EMAIL}
        </a>
      </div>
    </div>
  );
}

function Reason({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-card bg-danger-subtle p-4 md:p-5">
      <span className="mt-0.5 flex shrink-0 text-danger">{icon}</span>
      <div className="flex flex-col gap-1">
        <h2 className="type-body-m-strong text-fg">{title}</h2>
        <p className="type-body-m text-fg">{children}</p>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-m-strong break-words text-fg">{value || "Not recorded"}</dd>
    </div>
  );
}
