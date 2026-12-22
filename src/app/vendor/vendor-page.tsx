import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/** Title bar and content area for a vendor workspace page. */
export function VendorPage({
  title,
  meta,
  back,
  children,
}: {
  title: ReactNode;
  /** Shown at the right of the title bar, such as a date or a status. */
  meta?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-line border-b bg-surface">
        <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:min-h-[72px] md:px-8">
          <div className="flex min-w-0 flex-[1_1_auto] flex-col">
            {back && (
              <Link
                href={back.href}
                className="focus-ring type-body-s-strong -ml-1 inline-flex items-center gap-0.5 self-start rounded-control text-fg-secondary hover:text-fg"
              >
                <ChevronLeft
                  size={18}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden
                />
                {back.label}
              </Link>
            )}
            <h1 className="type-heading-l text-fg">{title}</h1>
          </div>
          {meta && <div className="flex shrink-0 items-center gap-2">{meta}</div>}
        </div>
      </header>
      <div className="flex flex-col gap-4 px-4 py-4 md:gap-5 md:px-8 md:py-6">
        {children}
      </div>
    </>
  );
}

/** "Mon 14 Dec 2026, 10:44" in Lagos time. */
export function lagosNow() {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(new Date());
}
