"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";

const CHECK_EVERY_MS = 4000;
const GIVE_UP_AFTER_MS = 60_000;

/**
 * Shown while Paystack hasn't confirmed a payment yet. Re-reads the order
 * every few seconds; the page switches to the paid view once the webhook or
 * callback has recorded the payment.
 */
export function PaymentWaiting({
  retryHref,
  supportHref,
}: {
  retryHref: string;
  supportHref: string;
}) {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (gaveUp) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started > GIVE_UP_AFTER_MS) {
        window.clearInterval(timer);
        setGaveUp(true);
        return;
      }
      router.refresh();
    }, CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [gaveUp, router]);

  if (!gaveUp) {
    return (
      <Alert tone="info" title="Confirming your payment" role="status">
        <span className="flex items-center gap-2">
          <LoaderCircle
            size={16}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className="animate-spin motion-reduce:animate-none"
          />
          Waiting for Paystack. This usually takes a few seconds. Please don't
          pay again.
        </span>
      </Alert>
    );
  }

  return (
    <>
      <Alert tone="warning" title="Payment not confirmed yet" role="status">
        If money has left your account, don't pay again: contact support with
        your order reference and we'll check with Paystack. If you didn't finish
        paying, you can try again.
      </Alert>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <a
          href={supportHref}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses({ className: "w-full sm:w-auto" })}
        >
          Contact support
        </a>
        <a
          href={retryHref}
          className={buttonClasses({
            variant: "secondary",
            className: "w-full sm:w-auto",
          })}
        >
          I didn't pay, try again
        </a>
      </div>
    </>
  );
}
