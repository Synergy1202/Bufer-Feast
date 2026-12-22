import Link from "next/link";
import { isDemoMode } from "@/lib/demo/mode";

/** Shown on every page in demo mode, so sample data is never mistaken for real. */
export function DemoBanner() {
  if (!isDemoMode()) return null;
  return (
    <div className="bg-demo-subtle text-fg print:hidden">
      <p className="type-body-s mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center">
        <span>
          <strong className="font-semibold text-demo">Demo mode.</strong>{" "}
          Sample data only. No real orders, payments or deliveries.
        </span>
        <Link
          href="/login"
          className="focus-ring rounded-sm font-semibold text-fg underline"
        >
          Switch account or reset
        </Link>
      </p>
    </div>
  );
}
