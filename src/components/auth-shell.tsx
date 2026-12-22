import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Page frame shared by sign-in, account creation and code verification. */
export function AuthShell({
  title,
  intro,
  back,
  children,
}: {
  title: string;
  intro?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[440px] flex-col gap-3.5 px-4 py-4 md:py-10">
        {back && (
          <Link
            href={back.href}
            className="focus-ring type-body-s-strong -ml-1 inline-flex h-11 items-center gap-1 self-start rounded-control pr-2 text-fg-secondary hover:text-fg"
          >
            <ChevronLeft
              size={20}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
            />
            {back.label}
          </Link>
        )}
        <h1 className="type-heading-l text-fg md:type-display-l">{title}</h1>
        {intro && <p className="type-body-m text-fg-secondary">{intro}</p>}
        {children}
      </div>
    </div>
  );
}

/** "or" divider between two ways of doing the same thing. */
export function OrDivider({ children }: { children: ReactNode }) {
  return (
    <div className="type-body-s flex items-center gap-3 text-fg-secondary">
      <span className="h-px flex-1 bg-line" aria-hidden />
      {children}
      <span className="h-px flex-1 bg-line" aria-hidden />
    </div>
  );
}
