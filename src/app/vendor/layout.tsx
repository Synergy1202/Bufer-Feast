import type { ReactNode } from "react";
import { VendorApplicantBar, VendorNav } from "./vendor-nav";
import { vendorShellData } from "./vendor-shell-data";

export default async function VendorLayout({
  children,
}: {
  children: ReactNode;
}) {
  const shell = await vendorShellData();

  if (!shell?.approved) {
    return (
      <div className="min-h-screen bg-canvas text-fg">
        <VendorApplicantBar name={shell?.name ?? null} />
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg lg:flex-row">
      <VendorNav shell={shell} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
