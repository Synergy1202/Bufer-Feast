import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";

export const metadata: Metadata = { title: "Application sent" };

export default function VendorSignupSuccessPage() {
  return (
    <div className="flex-1 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-start gap-4 px-4 py-10">
        <CircleCheck
          size={40}
          strokeWidth={2}
          absoluteStrokeWidth
          aria-hidden
          className="text-success"
        />
        <h1 className="type-heading-l text-fg">Application sent</h1>
        <p className="type-body-m text-fg-secondary">
          We've received your vendor application. Our team will check your
          business details and documents before approving your kitchen.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/login" className={buttonClasses({ size: "m" })}>
            Sign in
          </Link>
          <Link
            href="/"
            className={buttonClasses({ variant: "secondary", size: "m" })}
          >
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
