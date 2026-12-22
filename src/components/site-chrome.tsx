"use client";

import { usePathname } from "next/navigation";
import { isRedesignedRoute } from "@/lib/redesign";
import { CustomerFooter } from "./customer-footer";
import { CustomerHeader } from "./customer-header";
import GlobalNavClient from "./GlobalNavClient";
import { SiteFooter } from "./site-footer";

export function HeaderSwitch({
  isLoggedIn,
  role,
  accountStatus,
}: {
  isLoggedIn: boolean;
  role: "customer" | "vendor" | "admin";
  accountStatus: string | null;
}) {
  const pathname = usePathname();
  // The vendor workspace and the admin portal bring their own navigation
  // (src/app/vendor/layout.tsx, src/app/admin/layout.tsx).
  for (const portal of ["/vendor", "/admin"]) {
    if (pathname === portal || pathname.startsWith(`${portal}/`)) return null;
  }
  if (role === "customer" && isRedesignedRoute(pathname)) {
    return <CustomerHeader isLoggedIn={isLoggedIn} />;
  }
  return (
    <GlobalNavClient
      isLoggedIn={isLoggedIn}
      role={role}
      accountStatus={accountStatus}
    />
  );
}

export function FooterSwitch({ hideLegacy }: { hideLegacy: boolean }) {
  const pathname = usePathname();
  if (isRedesignedRoute(pathname)) return <CustomerFooter />;
  return hideLegacy ? null : <SiteFooter />;
}
