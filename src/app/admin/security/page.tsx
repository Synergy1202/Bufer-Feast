import { redirect } from "next/navigation";

// The old Security page now lives on Team and activity, with the admin list.
export default function AdminSecurityPage() {
  redirect("/admin/team?tab=admins");
}
