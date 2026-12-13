import { ShieldAlert, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { Timeline, TimelineStep } from "@/components/ds/timeline";
import { dateTime, SUPPORT_EMAIL, whatsappLink } from "@/lib/order-status";
import { adminClient } from "@/lib/server/admin";
import { verifiedCustomer } from "@/lib/server/auth";
import { isApprovedVendorStatus } from "@/lib/vendor-status";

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
};

export default async function VendorPendingPage() {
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
    .select("business_name, status, rejection_reason, suspension_reason, reviewed_at, submitted_at")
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
  const name = profile.business_name || application?.business_name || "Your kitchen";
  const support = whatsappLink(
    `Hello Bufer Feast, I'm asking about the vendor application for ${name}.`,
  );

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-6 md:py-10">
      <div className="flex flex-col gap-2">
        <StatusBadge
          status={state === "review" ? "Pending review" : state === "rejected" ? "Rejected" : "Suspended"}
          label={state === "review" ? "Under review" : state === "rejected" ? "Not approved" : "Suspended"}
        />
        <h1 className="type-heading-l text-fg">
          {state === "review"
            ? "We're reviewing your application"
            : state === "rejected"
              ? "Your application wasn't approved"
              : "Your vendor account is suspended"}
        </h1>
        <p className="type-body-m text-fg-secondary">{name}</p>
      </div>

      {state === "review" && (
        <Card className="flex flex-col gap-4 md:p-5">
          <Timeline label="Application progress">
            <TimelineStep
              state="done"
              title="Application sent"
              detail={application?.submitted_at ? dateTime(application.submitted_at) : undefined}
            />
            <TimelineStep
              state="current"
              title="Checking your details"
              detail="Our team checks your business details, ID and CAC certificate."
            />
            <TimelineStep
              state="upcoming"
              title="Approved"
              detail="You can then add dishes and start taking orders."
              last
            />
          </Timeline>
          <p className="type-body-s text-fg-secondary">
            We'll update this page when there's a decision. You don't need to
            do anything for now.
          </p>
        </Card>
      )}

      {state === "rejected" && (
        <Reason icon={<TriangleAlert size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />} title="Reason">
          {rejectionReason || "No reason was recorded."}
          <span className="mt-2 block text-fg-secondary">
            If you can fix this, contact support and we'll tell you how to
            apply again.
          </span>
        </Reason>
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
        <a href={support} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: state === "review" ? "secondary" : "primary", size: "m" })}>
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
