"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { TextField } from "@/components/ds/text-field";
import { supabase } from "@/lib/supabaseClient";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/reset-password` },
      );
      if (resetError) throw resetError;
      setSent(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't send a reset link. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={sent ? "Check your inbox" : "Forgot your password?"}
      intro={
        sent
          ? undefined
          : "Enter your email and we'll send you a link to choose a new password."
      }
      back={{ href: "/login", label: "Back to sign in" }}
    >
      {sent ? (
        <Card className="flex flex-col gap-4 p-5">
          <Alert tone="success" title="Reset link sent" role="status">
            We sent a link to <strong>{email}</strong>. Open it before it expires to set a new password. If it doesn't open, copy the link into your usual browser.
          </Alert>
          <p className="type-body-s text-fg-secondary">
            Don't see it? Check your spam folder, or try again.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setSent(false);
              setError("");
            }}
          >
            Use a different email
          </Button>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4 p-5">
          {error && (
            <Alert tone="danger" title="Couldn't send reset link" role="alert">
              {error}
            </Alert>
          )}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        </Card>
      )}

      <p className="type-body-s text-center text-fg-secondary">
        Remember your password?{" "}
        <Link
          href="/login"
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
