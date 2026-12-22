"use client";

import { cn } from "cn";
import { Menu, ShoppingCart, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/ds/wordmark";
import { useCart } from "@/context/cart-context";

const appLinks = [
  { href: "/kitchens", label: "Find food" },
  { href: "/orders", label: "My orders" },
  { href: "/support", label: "Help" },
];

const marketingLinks = [
  { href: "/kitchens", label: "Browse vendors" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About us" },
  { href: "/signup", label: "For vendors" },
  { href: "/support", label: "Help" },
];

const iconButton =
  "focus-ring relative flex size-11 shrink-0 items-center justify-center rounded-full text-fg hover:bg-quiet";

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export function CustomerHeader({ isLoggedIn }: { isLoggedIn: boolean }) {
  const pathname = usePathname();
  const { items } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const accountHref = isLoggedIn ? "/account" : "/login";
  const cartCount = items.length;
  const marketing = pathname === "/about" || pathname === "/how-it-works";
  const links = marketing ? marketingLinks : appLinks;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-1 pr-1 pl-4 md:h-[72px] md:gap-6 md:px-6">
        <Link
          href="/"
          className="focus-ring shrink-0 rounded-control"
          aria-label="Bufer Feast home"
        >
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {links.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring type-body-m-strong rounded-control pb-0.5 transition-colors",
                  active
                    ? "border-b-2 border-action text-action"
                    : "text-fg-secondary hover:text-fg",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          {!marketing && (
            <Link
              href="/signup"
              className="focus-ring type-body-m-strong hidden rounded-control text-fg-secondary hover:text-fg md:inline"
            >
              For vendors
            </Link>
          )}
          <Link
            href="/basket"
            className={iconButton}
            aria-label={cartCount ? `Cart, ${cartCount} items` : "Cart"}
          >
            <ShoppingCart
              size={22}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
            />
            {cartCount > 0 && (
              <span className="type-label-s absolute top-1 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-action px-1 text-fg-inverse">
                {cartCount}
              </span>
            )}
          </Link>
          <Link
            href={accountHref}
            className={cn(
              iconButton,
              "hidden border border-line-strong bg-surface md:flex",
            )}
            aria-label={isLoggedIn ? "Account" : "Sign in"}
          >
            <User size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          </Link>
          <button
            type="button"
            className={cn(iconButton, "md:hidden")}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="customer-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            ) : (
              <Menu size={22} strokeWidth={2} absoluteStrokeWidth aria-hidden />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="customer-menu"
          aria-label="Mobile"
          className="surface-enter border-t border-line bg-surface px-2 py-2 md:hidden"
        >
          {[
            ...links,
            { href: accountHref, label: isLoggedIn ? "Account" : "Sign in" },
          ].map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href + link.label}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring type-body-m-strong flex h-12 items-center rounded-control px-3",
                  active ? "bg-action-subtle text-action" : "text-fg hover:bg-quiet",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
