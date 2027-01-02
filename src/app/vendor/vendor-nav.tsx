"use client";

import { cn } from "cn";
import {
  Clock,
  LayoutGrid,
  List,
  LogOut,
  MessageCircle,
  Package,
  ReceiptText,
  Settings,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import { logoutCustomer } from "@/lib/auth-store";
import { Wordmark } from "@/components/ds/wordmark";
import type { VendorShellData } from "./vendor-shell-data";

const icon = { size: 18, strokeWidth: 2, absoluteStrokeWidth: true } as const;

const LINKS = [
  { href: "/vendor/dashboard", label: "Dashboard", Icon: LayoutGrid },
  { href: "/vendor/orders", label: "Orders", Icon: ShoppingBag, badge: true },
  { href: "/vendor/messages", label: "Messages", Icon: MessageCircle },
  { href: "/vendor/prep-sheet", label: "Prep list", Icon: List },
  { href: "/vendor/menus", label: "Catalogue", Icon: Package },
  { href: "/vendor/availability", label: "Availability", Icon: Clock },
  { href: "/vendor/settlements", label: "Earnings", Icon: ReceiptText },
  { href: "/vendor/settings", label: "Settings", Icon: Settings },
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

export function VendorNav({ shell }: { shell: VendorShellData }) {
  const pathname = usePathname();
  const { pending, signOut } = useSignOut();
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const links = LINKS.map(({ href, label, Icon, ...rest }) => {
    const count = "badge" in rest && shell.newOrders > 0 ? shell.newOrders : 0;
    return { href, label, Icon, count };
  });

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="print:hidden sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-line border-r bg-surface lg:flex">
        <div className="flex flex-col gap-1 px-4 pt-5 pb-4">
          <Link
            href="/vendor/dashboard"
            className="focus-ring self-start rounded-control"
            aria-label="Vendor dashboard"
          >
            <Wordmark />
          </Link>
          <span className="type-caption text-fg-secondary">
            Vendor workspace
          </span>
        </div>
        <nav aria-label="Vendor" className="flex flex-1 flex-col gap-1 px-3">
          {links.map(({ href, label, Icon, count }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className="focus-ring type-body-m flex h-11 items-center gap-3 rounded-control px-3 text-fg-secondary hover:bg-quiet hover:text-fg aria-[current=page]:bg-action-subtle aria-[current=page]:font-semibold aria-[current=page]:text-fg-action"
            >
              <Icon {...icon} aria-hidden />
              <span className="flex-1">{label}</span>
              {count > 0 && (
                <span className="type-label-s flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1.5 text-fg-inverse">
                  {count}
                  <span className="sr-only"> new</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-2 p-3">
          <div className="flex items-center gap-3 rounded-card bg-quiet p-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-fg-secondary">
              <User {...icon} aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="type-body-s-strong truncate text-fg">
                {shell.name}
              </span>
              <span className="type-caption text-fg-secondary">
                {shell.isOpen ? "Taking orders" : "Closed to new orders"}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={signOut}
            disabled={pending}
            className="focus-ring type-body-s-strong flex h-10 items-center gap-2 rounded-control px-3 text-fg-secondary hover:bg-quiet hover:text-fg"
          >
            <LogOut {...icon} aria-hidden />
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Phone and tablet: top bar plus a scrolling tab row */}
      <div className="sticky top-0 z-40 border-line border-b bg-surface lg:hidden print:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Link
            href="/vendor/dashboard"
            className="focus-ring rounded-control"
            aria-label="Vendor dashboard"
          >
            <Wordmark />
          </Link>
          <span className="flex-1" />
          <span className="type-body-s-strong hidden max-w-[40vw] truncate text-fg-secondary sm:inline">
            {shell.name}
          </span>
          <button
            type="button"
            onClick={signOut}
            disabled={pending}
            aria-label="Sign out"
            className="focus-ring flex size-11 items-center justify-center rounded-control text-fg-secondary hover:bg-quiet"
          >
            <LogOut {...icon} aria-hidden />
          </button>
        </div>
        <nav
          aria-label="Vendor"
          className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]"
        >
          {links.map(({ href, label, count }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cn(
                "focus-ring type-body-s-strong flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-fg-secondary",
                "aria-[current=page]:bg-ink aria-[current=page]:text-fg-inverse",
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

/** Frame for vendors who aren't approved yet: no workspace links. */
export function VendorApplicantBar({ name }: { name: string | null }) {
  const { pending, signOut } = useSignOut();
  return (
    <div className="border-line border-b bg-surface">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 md:h-[72px] md:px-6">
        <Link href="/" className="focus-ring rounded-control" aria-label="Bufer Feast home">
          <Wordmark />
        </Link>
        <span className="flex-1" />
        {name && (
          <span className="type-body-s-strong hidden items-center gap-1.5 text-fg-secondary sm:flex">
            <Store {...icon} aria-hidden />
            {name}
          </span>
        )}
        <button
          type="button"
          onClick={signOut}
          disabled={pending}
          className="focus-ring type-body-s-strong flex h-11 items-center gap-2 rounded-control px-3 text-fg-secondary hover:bg-quiet hover:text-fg"
        >
          <LogOut {...icon} aria-hidden />
          {pending ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
