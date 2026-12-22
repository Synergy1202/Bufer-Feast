"use client";

import { cn } from "cn";
import { Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { errorText, requestJson } from "@/lib/api-client";

type AccountType = "customer" | "vendor";

const CODE_LENGTH = 8;
const RESEND_AFTER_SECONDS = 60;

export function EmailOtpVerification({
  email,
  accountType,
  next = "",
}: {
  email: string;
  accountType: AccountType;
  /** Where a customer goes once verified, such as checkout. */
  next?: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // A code was just sent, so resending waits a minute.
  const [wait, setWait] = useState(RESEND_AFTER_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const isVendor = accountType === "vendor";
  const changeHref = isVendor
    ? "/signup"
    : next
      ? `/register?next=${encodeURIComponent(next)}`
      : "/register";

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!email) {
      setError("Your email address is missing. Please go back and try again.");
      return;
    }
    if (code.length !== CODE_LENGTH) {
      setError("Enter the 8-digit code from your email.");
      return;
    }
    setBusy(true);
    try {
      await requestJson<{ ok: boolean }>("/api/auth/verify-otp", {
        method: "POST",
        bodyJSON: JSON.stringify({ email, token: code }),
      });
      router.replace(isVendor ? "/vendor/pending" : next || "/account");
      router.refresh();
    } catch (reason) {
      setError(errorText(reason));
      setBusy(false);
    }
  }

  async function resendCode() {
    setError("");
    setMessage("");
    if (!email) {
      setError("Your email address is missing. Please go back and try again.");
      return;
    }
    setResending(true);
    try {
      const result = await requestJson<{ message: string }>(
        "/api/auth/resend-otp",
        { method: "POST", bodyJSON: JSON.stringify({ email }) },
      );
      setMessage(result.message || "We've sent a new code.");
      setCode("");
      setWait(RESEND_AFTER_SECONDS);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setResending(false);
    }
  }

  const minutes = Math.floor(wait / 60);
  const seconds = String(wait % 60).padStart(2, "0");

  return (
    <AuthShell
      title="Enter the 8-digit code"
      back={{ href: changeHref, label: "Back" }}
      intro={
        <>
          Sent to{" "}
          <span className="type-body-m-strong text-fg">
            {email || "your email"}
          </span>
          . Check your spam folder if it hasn't arrived.
        </>
      }
    >
      {isVendor && (
        <Alert tone="info" title="Your application is saved">
          It stays pending until our team reviews and approves it.
        </Alert>
      )}

      <form onSubmit={verifyCode} className="flex flex-col gap-3.5">
        <label htmlFor="email-otp" className="sr-only">
          8-digit code
        </label>
        <div className="relative">
          {/* One real input for typing, pasting and autofill; the boxes only show it. */}
          <input
            id="email-otp"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{8}"
            maxLength={CODE_LENGTH}
            value={code}
            onChange={(event) =>
              setCode(
                event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH),
              )
            }
            aria-invalid={error ? true : undefined}
            className="peer absolute inset-0 z-10 w-full cursor-text opacity-0"
            required
          />
          <div className="grid grid-cols-8 gap-2" aria-hidden>
            {Array.from({ length: CODE_LENGTH }, (_, index) => {
              const active = index === Math.min(code.length, CODE_LENGTH - 1);
              return (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are fixed positions.
                  key={index}
                  className={cn(
                    "type-heading-l flex h-14 items-center justify-center rounded-card border bg-surface text-fg",
                    error ? "border-danger" : "border-line-strong",
                    active &&
                      "peer-focus:border-ink peer-focus:shadow-[inset_0_0_0_1px_var(--color-ink)]",
                  )}
                >
                  {code[index] ?? ""}
                </span>
              );
            })}
          </div>
        </div>

        <p className="type-body-s flex items-center gap-1.5 text-fg-secondary">
          <Clock size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          {wait > 0 ? (
            `Resend code in ${minutes}:${seconds}`
          ) : (
            <button
              type="button"
              onClick={resendCode}
              disabled={resending || busy}
              className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline disabled:text-fg-tertiary"
            >
              {resending ? "Sending a new code…" : "Resend code"}
            </button>
          )}
        </p>

        {error && (
          <Alert tone="danger" title="That code didn't work" role="alert">
            {error}
          </Alert>
        )}
        {message && (
          <p role="status" className="type-body-s text-success">
            {message}
          </p>
        )}

        <Button
          type="submit"
          disabled={busy || code.length !== CODE_LENGTH || !email}
          className="w-full"
        >
          {busy ? "Checking…" : "Verify and continue"}
        </Button>
      </form>

      <p className="type-body-s text-center text-fg-secondary">
        Wrong email?{" "}
        <Link
          href={changeHref}
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Change
        </Link>
      </p>
      <p className="type-body-s text-center text-fg-secondary">
        Already confirmed?{" "}
        <Link
          href={next ? `/login?redirect=${encodeURIComponent(next)}` : "/login"}
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
