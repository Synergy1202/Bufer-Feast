import type { BadgeStatus } from "@/components/ds/status-badge";
import { hasOpenChangeRequest } from "@/lib/vendor-changes";

/** The columns of fernami_vendor_applications the admin pages read. */
export type VendorApplication = {
  user_id: string;
  business_name: string | null;
  full_legal_name: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  vendor_type: string | null;
  category: string | null;
  location: string | null;
  public_area: string | null;
  status: string | null;
  submitted_at: string | null;
  resubmitted_at: string | null;
  reviewed_at: string | null;
  id_proof_type: string | null;
  id_proof_number: string | null;
  id_document_url: string | null;
  cac_number: string | null;
  cac_document_url: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  changes_requested_at: string | null;
  changes_requested_note: string | null;
  changes_requested_items: unknown;
  rejection_reason: string | null;
  suspension_reason: string | null;
};

export const APPLICATION_COLUMNS = `
  user_id, business_name, full_legal_name, full_name, email, phone,
  vendor_type, category, location, public_area, status, submitted_at,
  resubmitted_at, reviewed_at, id_proof_type, id_proof_number,
  id_document_url, cac_number, cac_document_url, bank_name, account_number,
  account_name, changes_requested_at, changes_requested_note,
  changes_requested_items, rejection_reason, suspension_reason
`;

export function isPendingApplication(application: Pick<VendorApplication, "status">) {
  return application.status === "pending_review" || application.status === "pending";
}

/**
 * Where a vendor stands. A suspension is saved on the profile, not the
 * application, so the profile's status is needed too.
 */
export function vendorBadge(
  application: VendorApplication,
  profileStatus: string | null | undefined,
): { status: BadgeStatus; label?: string } {
  if (profileStatus === "suspended" || application.status === "suspended") {
    return { status: "Suspended" };
  }
  if (isPendingApplication(application)) {
    return hasOpenChangeRequest(application)
      ? { status: "Changes requested" }
      : { status: "Pending review" };
  }
  if (application.status === "rejected") return { status: "Rejected" };
  if (application.status === "approved" || application.status === "active") {
    return { status: "Verified" };
  }
  return { status: "Draft", label: application.status ?? "Unknown" };
}

/** ID, CAC certificate and bank account: how many of the three were sent. */
export function documentsSent(application: VendorApplication) {
  return [
    application.id_document_url,
    application.cac_document_url,
    application.bank_name && application.account_number,
  ].filter(Boolean).length;
}

export function vendorName(application: VendorApplication) {
  return application.business_name?.trim() || "Unnamed business";
}
