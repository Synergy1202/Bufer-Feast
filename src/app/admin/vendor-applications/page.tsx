import { redirect } from "next/navigation";

// Vendor applications now live in the Vendors section.
export default function VendorApplicationsPage() {
  redirect("/admin/vendors");
}
