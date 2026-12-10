import Link from "next/link";
import { Wordmark } from "@/components/ds/wordmark";

const linkClass =
  "focus-ring type-body-s rounded-control text-fg-secondary hover:text-fg";

export function CustomerFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 md:grid-cols-4 md:px-6">
        <div className="flex flex-col gap-3">
          <Wordmark />
          <p className="type-body-s max-w-xs text-fg-secondary">
            Bulk food for homes, offices and events, from independent Lagos
            kitchens.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg">Company</h2>
          <Link href="/about" className={linkClass}>
            About us
          </Link>
          <Link href="/how-it-works" className={linkClass}>
            How it works
          </Link>
          <Link href="/signup" className={linkClass}>
            Sell on Bufer Feast
          </Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg">Contact</h2>
          <a
            href="https://wa.me/2349131246555"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            WhatsApp: +234 913 124 6555
          </a>
          <a href="mailto:buferfeast@gmail.com" className={linkClass}>
            Email: buferfeast@gmail.com
          </a>
          <span className="type-body-s text-fg-secondary">
            Support: Mon to Sun, 8am to 9pm
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="type-label-s text-fg">Follow us</h2>
          <a
            href="https://instagram.com/bufer_feast"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            Instagram · @bufer_feast
          </a>
          <a
            href="https://www.tiktok.com/@bufer_feast"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            TikTok · @bufer_feast
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="type-body-s mx-auto flex max-w-[1200px] flex-col justify-between gap-2 px-4 py-6 text-fg-tertiary md:flex-row md:px-6">
          <span>© 2026 Bufer Feast</span>
          <span>Legal pages will be published before public launch</span>
        </div>
      </div>
    </footer>
  );
}
