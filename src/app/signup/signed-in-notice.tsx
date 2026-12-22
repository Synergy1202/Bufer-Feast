"use client";

import Link from "next/link";
import { useTransition } from "react";
import { logoutCustomer } from "@/lib/auth-store";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";

/** /signup for someone already signed in as a customer or admin. */
export function SignedInNotice({ email }: { email: string }) {
  const [pending, start] = useTransition();
  const signOut = () =>
    start(async () => {
      try {
        await logoutCustomer();
      } finally {
        window.location.href = "/signup";
      }
    });

  return (
    <Card className="flex flex-col gap-3 md:p-6">
      <h2 className="type-heading-s text-fg">Sign out to apply</h2>
      <p className="type-body-m text-fg-secondary">
        You're signed in as <span className="text-fg">{email}</span>. A vendor
        account needs its own email address, separate from your customer
        account. Sign out, then apply with your kitchen's email.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={signOut}
          disabled={pending}
          className={buttonClasses({ size: "m" })}
        >
          {pending ? "Signing out…" : "Sign out and apply"}
        </button>
        <Link href="/" className={buttonClasses({ variant: "secondary", size: "m" })}>
          Back to home
        </Link>
      </div>
    </Card>
  );
}
