import "server-only";
import { takingOrdersNow } from "@/lib/kitchen-schedule";
import { authClient, verifiedCustomer } from "@/lib/server/auth";
import { isApprovedVendorStatus } from "@/lib/vendor-status";

export type VendorShellData = {
  approved: boolean;
  name: string;
  isOpen: boolean;
  /** Paid orders still waiting for the kitchen to accept or reject. */
  newOrders: number;
};

/**
 * What the vendor sidebar shows. Never throws: pages still enforce access
 * themselves with requireVendor(), and the shell falls back to a plain frame.
 */
export async function vendorShellData(): Promise<VendorShellData | null> {
  try {
    const user = await verifiedCustomer();
    if (!user) return null;
    const client = await authClient();
    const { data: profile } = await client
      .from("profiles")
      .select("role, status, business_name, full_name, is_open, opening_hours")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "vendor") return null;

    const approved = isApprovedVendorStatus(profile.status);
    let newOrders = 0;
    if (approved) {
      const { count } = await client
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("vendor_id", user.id)
        .eq("payment_status", "paid")
        .eq("status", "pending");
      newOrders = count ?? 0;
    }

    return {
      approved,
      name:
        (profile.business_name as string | null)?.trim() ||
        (profile.full_name as string | null)?.trim() ||
        "Your kitchen",
      isOpen: takingOrdersNow(profile.is_open, profile.opening_hours),
      newOrders,
    };
  } catch {
    return null;
  }
}
