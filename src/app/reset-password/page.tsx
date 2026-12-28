"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { TextField } from "@/components/ds/text-field";

type Status = "checking" | "ready" | "invalid";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function verifyLink() {
      try {
        const response = await fetch("/api/auth/recovery", { cache: "no-store" });
        const data = await response.json();
        setStatus(response.ok && data.pending ? "ready" : "invalid");
      } catch {
        setStatus("invalid");
      }
    }

    void verifyLink();
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("Password must be between 8 and 128 characters.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.invalid) {
          setError(data.error || "Request a new reset link.");
          setStatus("invalid");
          return;
        }
        throw new Error(data.error || "We couldn't update your password.");
      }
      setSuccess(
        "Your password has been updated. Redirecting you to sign in...",
      );
      window.setTimeout(() => router.push("/login"), 2000);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "We couldn't update your password. Please request a new link.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={status === "ready" ? "Set a new password" : "Reset your password"}
      intro={
        status === "ready"
          ? "Choose a new password for your Bufer Feast account."
          : undefined
      }
      back={{ href: "/login", label: "Back to sign in" }}
    >
      {status === "checking" && (
        <Card className="p-5">
          <p className="type-body-m text-fg-secondary">
            Checking your reset link
          </p>
        </Card>
      )}

      {status === "invalid" && (
        <>
          <Alert
            tone="danger"
            title="This reset link can't be used"
            role="alert"
          >
            {error || "It may have expired or already been used. Request a fresh reset link."}
          </Alert>
          <Link
            href="/forgot-password"
            className={buttonClasses({ className: "w-full" })}
          >
            Send a new reset link
          </Link>
        </>
      )}

      {status === "ready" && (
        <Card className="flex flex-col gap-4 p-5">
          {success && <Alert tone="success" title={success} role="status" />}
          {error && (
            <Alert tone="danger" title="Couldn't update password" role="alert">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <TextField
              label="New password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              helper="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <TextField
              label="Confirm new password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
            <Button
              type="submit"
              disabled={loading || Boolean(success)}
              className="w-full"
            >
              {loading ? "Updating..." : "Update password"}
            </Button>
          </form>
        </Card>
      )}
    </AuthShell>
  );
}
