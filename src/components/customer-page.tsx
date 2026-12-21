import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Single-column page frame for the order screens. */
export function CustomerPage({
  title,
  back,
  children,
}: {
  title: string;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto flex max-w-[640px] flex-col gap-4 px-4 py-4 md:py-8">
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
        {children}
      </div>
    </div>
  );
}
