"use client";

import { cn } from "cn";
import {
  ChartColumn,
  CookingPot,
  Flag,
  Gift,
  HandCoins,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  ReceiptText,
  ShieldCheck,
  Truck,
  User,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { Wordmark } from "@/components/ds/wordmark";
import { logoutCustomer } from "@/lib/auth-store";
import type { AdminShellData } from "./admin-shell-data";

const icon = { size: 18, strokeWidth: 2, absoluteStrokeWidth: true } as const;

// Only the sections that work today. Settings join once their backend is
// built.
const LINKS = [
  { href: "/admin", label: "Overview", Icon: LayoutGrid, exact: true },
  { href: "/admin/vendors", label: "Vendors", Icon: ShieldCheck, badge: "pendingVendors" },
  { href: "/admin/customers", label: "Customers", Icon: Users },
  { href: "/admin/promotions", label: "Promotions", Icon: Gift },
  { href: "/admin/orders", label: "Orders", Icon: ReceiptText },
  { href: "/admin/problems", label: "Problems", Icon: Flag, badge: "openProblems" },
  { href: "/admin/chat-flags", label: "Chat flags", Icon: Flag },
  { href: "/admin/support", label: "Support", Icon: LifeBuoy, badge: "openSupport" },
  { href: "/admin/catalogue", label: "Catalogue", Icon: CookingPot },
  { href: "/admin/logistics", label: "Logistics", Icon: Truck },
  { href: "/admin/financials", label: "Financials", Icon: Wallet },
  { href: "/admin/payouts", label: "Payouts", Icon: HandCoins },
  { href: "/admin/reports", label: "Reports", Icon: ChartColumn },
  { href: "/admin/team", label: "Team", Icon: UserCog },
] as const;

function useSignOut() {
  const [pending, start] = useTransition();
  return {
    pending,
    signOut: () =>
      start(async () => {
        // A route, not a server action: an action that clears cookies makes
        // Next re-render this page first, which fails once no one is signed in.
        try {
          await logoutCustomer();
        } finally {
          window.location.href = "/login";
        }
      }),
  };
}

export function AdminNav({ shell }: { shell: AdminShellData }) {
  const pathname = usePathname();
  const { pending, signOut } = useSignOut();

  const links = LINKS.map(({ href, label, Icon, ...rest }) => ({
    href,
    label,
    Icon,
    current:
      "exact" in rest
        ? pathname === href
        : pathname === href || pathname.startsWith(`${href}/`),
    count: "badge" in rest ? shell[rest.badge] : 0,
  }));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="print:hidden sticky top-0 hidden h-dvh w-[256px] shrink-0 flex-col bg-ink text-fg-inverse lg:flex">
        <div className="flex shrink-0 flex-col gap-1.5 px-4 pt-5 pb-5">
          <Link
            href="/admin"
            className="focus-ring self-start rounded-control"
            aria-label="Admin overview"
          >
            <Wordmark inverse />
          </Link>
          <span className="type-caption text-white/70">Admin</span>
        </div>
        <nav
          aria-label="Admin"
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]"
        >
          {links.map(({ href, label, Icon, current, count }) => (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className="focus-ring type-body-m flex h-10 shrink-0 items-center gap-3 rounded-control px-3 text-white/85 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:font-semibold aria-[current=page]:text-white [&[aria-current=page]_svg]:text-brand-orange"
            >
              <Icon {...icon} aria-hidden />
              <span className="flex-1">{label}</span>
              {count > 0 && (
                <span className="type-label-s flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1.5 text-fg-inverse">
                  {count}
                  <span className="sr-only"> waiting</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 flex-col gap-2 p-4">
          <div className="flex items-center gap-3 rounded-card bg-white/10 p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/85">
              <User {...icon} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="type-body-s-strong truncate text-white">
                {shell.name}
              </span>
              <span className="type-caption truncate text-white/70">
                {shell.email ?? "Administrator"}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={signOut}
            disabled={pending}
            className="focus-ring type-body-s-strong flex h-10 items-center gap-2 rounded-control px-3 text-white/85 hover:bg-white/10 hover:text-white"
          >
            <LogOut {...icon} aria-hidden />
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Phone and tablet: top bar plus a scrolling tab row */}
      <div className="sticky top-0 z-40 bg-ink text-fg-inverse lg:hidden print:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Link
            href="/admin"
            className="focus-ring rounded-control"
            aria-label="Admin overview"
          >
            <Wordmark inverse />
          </Link>
          <span className="type-caption text-white/70">Admin</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={signOut}
            disabled={pending}
            aria-label="Sign out"
            className="focus-ring flex size-11 items-center justify-center rounded-control text-white/85 hover:bg-white/10"
          >
            <LogOut {...icon} aria-hidden />
          </button>
        </div>
        <nav
          aria-label="Admin"
          className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]"
        >
          {links.map(({ href, label, current, count }) => (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "focus-ring type-body-s-strong flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-white/85",
                "aria-[current=page]:bg-surface aria-[current=page]:text-fg",
              )}
            >
              {label}
              {count > 0 && (
                <span className="type-label-s flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1.5 text-fg-inverse">
                  {count}
                </span>
              )}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
