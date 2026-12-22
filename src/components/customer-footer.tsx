import Link from "next/link";
import { Wordmark } from "@/components/ds/wordmark";

const linkClass =
  "focus-ring type-body-s rounded-control text-fg-inverse/70 hover:text-fg-inverse";

export function CustomerFooter() {
  return (
    <footer className="mt-auto bg-ink text-fg-inverse">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 md:grid-cols-[minmax(0,1.1fr)_repeat(4,minmax(0,1fr))] md:px-6">
        <div className="flex flex-col gap-3">
          <Wordmark inverse />
          <p className="type-body-s max-w-xs text-fg-inverse/70">
            Bulk meals, small chops, snacks and drinks for homes, offices and
            events.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg-inverse">Customers</h2>
          <Link href="/kitchens" className={linkClass}>Browse vendors</Link>
          <Link href="/how-it-works" className={linkClass}>How it works</Link>
          <Link href="/support" className={linkClass}>Help centre</Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg-inverse">Vendors</h2>
          <Link href="/signup" className={linkClass}>Become a vendor</Link>
          <Link href="/support" className={linkClass}>Vendor terms</Link>
          <Link href="/support" className={linkClass}>Vendor support</Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg-inverse">Company</h2>
          <Link href="/about" className={linkClass}>About us</Link>
          <Link href="/support" className={linkClass}>Contact</Link>
          <span className="type-body-s text-fg-inverse/70">Careers (placeholder)</span>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg-inverse">Legal</h2>
          <Link href="/support" className={linkClass}>Terms of Service</Link>
          <Link href="/support" className={linkClass}>Privacy Policy (NDPA 2023)</Link>
          <Link href="/support" className={linkClass}>Refunds &amp; cancellations</Link>
        </div>
      </div>
      <div className="border-t border-fg-inverse/15">
        <div className="type-caption mx-auto flex max-w-[1200px] flex-col justify-between gap-2 px-4 py-6 text-fg-inverse/60 md:flex-row md:px-6">
          <span>© 2026 [Legal entity name — TBD]</span>
          <span>Bulk food, scheduled for your day.</span>
        </div>
      </div>
    </footer>
  );
}
