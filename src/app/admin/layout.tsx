import type { ReactNode } from "react";
import { AdminNav } from "./admin-nav";
import { adminShellData } from "./admin-shell-data";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const shell = await adminShellData();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-fg lg:flex-row">
      {shell && <AdminNav shell={shell} />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
