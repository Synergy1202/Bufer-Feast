import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function sideNavItemClasses({
  active = false,
  className,
}: { active?: boolean; className?: string } = {}) {
  return cn(
    "focus-ring type-body-s inline-flex h-9 w-full items-center gap-2 rounded-control px-3 transition-colors",
    active
      ? "bg-action-subtle font-medium text-action"
      : "text-fg-secondary hover:bg-quiet hover:text-fg",
    className,
  );
}

export function SideNav({
  children,
  label = "Account",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <nav
      aria-label={label}
      className={cn("flex w-full flex-col gap-1 md:w-[200px]", className)}
    >
      {children}
    </nav>
  );
}

export function SideNavItem({
  href,
  icon: Icon,
  children,
  active = false,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={sideNavItemClasses({ active })}
    >
      <Icon size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      <span className="min-w-0 truncate">{children}</span>
    </Link>
  );
}
