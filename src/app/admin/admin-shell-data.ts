import "server-only";
import { adminClient } from "@/lib/server/admin";
import { authClient, verifiedCustomer } from "@/lib/server/auth";
import { countOpenProblems } from "@/lib/server/order-problems";
import { countOpenSupport } from "@/lib/server/support";

export type AdminShellData = {
  name: string;
  email: string | null;
  /** Vendor applications still waiting for a decision. */
  pendingVendors: number;
  /** Problems customers reported that no admin has resolved yet. */
  openProblems: number;
  /** Contact Support messages no admin has closed. */
  openSupport: number;
};

/**
 * What the admin sidebar shows. Never throws: pages still enforce access
 * themselves with requireAdmin(), and the layout falls back to a plain frame.
 */
export async function adminShellData(): Promise<AdminShellData | null> {
  try {
    const user = await verifiedCustomer();
    if (!user) return null;
    const { data: profile } = await (await authClient())
      .from("profiles")
      .select("role, status, full_name, email")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin" || profile.status !== "active") return null;

    const admin = adminClient();
    const [{ count }, openProblems, openSupport] = await Promise.all([
      admin
        .from("fernami_vendor_applications")
        .select("user_id", { count: "exact", head: true })
        .in("status", ["pending_review", "pending"]),
      countOpenProblems(admin),
      countOpenSupport(admin),
    ]);

    return {
      name: (profile.full_name as string | null)?.trim() || "Administrator",
      email: (profile.email as string | null) ?? null,
      pendingVendors: count ?? 0,
      openProblems,
      openSupport,
    };
  } catch {
    return null;
  }
}
