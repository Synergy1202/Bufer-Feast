"use client";

import { cn } from "cn";
import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  LogOut,
  Menu,
  Settings,
  ShoppingBag,
  Store,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Wordmark } from "@/components/ds/wordmark";
import { logoutCustomer } from "@/lib/auth-store";
import { isApprovedVendorStatus } from "@/lib/vendor-status";

interface GlobalNavClientProps {
  isLoggedIn: boolean;
  role: "customer" | "vendor" | "admin";
  accountStatus: string | null;
}

const navLink =
  "focus-ring type-body-m-strong inline-flex items-center gap-2 rounded-control text-fg-secondary hover:text-fg";
const mobileLink =
  "focus-ring type-body-m-strong flex h-12 items-center rounded-control px-3 text-fg hover:bg-quiet";

export default function GlobalNavClient({
  isLoggedIn,
  role,
  accountStatus,
}: GlobalNavClientProps) {
  const [loggingOut, startTransition] = useTransition();
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    startTransition(async () => {
      try {
        await logoutCustomer();
      } finally {
        window.location.href = "/login";
      }
    });
  }

  const isAdmin = role === "admin" && accountStatus === "active";
  const isApprovedVendor = role === "vendor" && isApprovedVendorStatus(accountStatus);
  const isPendingVendor = role === "vendor" && !isApprovedVendorStatus(accountStatus);

  const brandHref = isAdmin ? "/admin" : isApprovedVendor ? "/vendor/dashboard" : "/";

  const links = isAdmin
    ? [
        { href: "/admin", label: "Admin", icon: BarChart3 },
        { href: "/admin/vendors", label: "Vendors", icon: ClipboardCheck },
        { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
        { href: "/admin/customers", label: "Customers", icon: Users },
        { href: "/kitchens", label: "Marketplace", icon: Store },
      ]
    : isApprovedVendor
      ? [
          { href: "/vendor/dashboard", label: "Dashboard", icon: BarChart3 },
          { href: "/vendor/menus", label: "Menus", icon: UtensilsCrossed },
          { href: "/vendor/orders", label: "Orders", icon: ShoppingBag },
          { href: "/vendor/prep-sheet", label: "Prep sheet", icon: ClipboardList },
          { href: "/vendor/settings", label: "Settings", icon: Settings },
        ]
      : isPendingVendor
        ? [
            { href: "/vendor/pending", label: "Application status" },
            { href: "/", label: "Home" },
          ]
        : [
            { href: "/", label: "Home" },
            { href: "/kitchens", label: "Find food" },
            { href: "/basket", label: "Basket" },
            { href: "/orders", label: "My orders" },
            { href: "/account", label: "Account" },
          ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-4 px-4 md:h-[72px] md:px-6">
        <Link href={brandHref} className="focus-ring shrink-0 rounded-control" aria-label="Bufer Feast home">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 md:flex">
          {links.map((link) => {
            const Icon = "icon" in link ? link.icon : null;
            return (
              <Link key={link.href} href={link.href} className={navLink}>
                {Icon ? <Icon size={16} aria-hidden /> : null}
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex-1" />

        {isLoggedIn && (
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="focus-ring type-body-s-strong hidden h-10 items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-fg hover:bg-quiet disabled:opacity-50 md:inline-flex"
          >
            <LogOut size={16} aria-hidden />
            {loggingOut ? "Signing out..." : "Sign out"}
          </button>
        )}

        <button
          type="button"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="global-mobile-menu"
          onClick={() => setMobileOpen((open) => !open)}
          className="focus-ring inline-flex size-11 items-center justify-center rounded-full text-fg hover:bg-quiet md:hidden"
        >
          {mobileOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
        </button>
      </div>

      {mobileOpen && (
        <nav
          id="global-mobile-menu"
          aria-label="Mobile"
          className="border-t border-line bg-surface px-2 py-2 md:hidden"
        >
          {links.map((link) => {
            const Icon = "icon" in link ? link.icon : null;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(mobileLink, "gap-2")}
              >
                {Icon ? <Icon size={18} className="text-fg-secondary" aria-hidden /> : null}
                {link.label}
              </Link>
            );
          })}
          {isLoggedIn && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="focus-ring type-body-m-strong mt-1 flex h-12 w-full items-center gap-2 rounded-control px-3 text-danger hover:bg-danger-subtle disabled:opacity-50"
            >
              <LogOut size={18} aria-hidden />
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
