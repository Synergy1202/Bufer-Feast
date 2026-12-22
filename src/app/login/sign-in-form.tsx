"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AuthShell, OrDivider } from "@/components/auth-shell";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { TextField } from "@/components/ds/text-field";
import { NEXT_PATH_COOKIE } from "@/lib/safe-redirect";
import { supabase } from "@/lib/supabaseClient";
import { type LoginState, loginAction } from "./actions";

export function SignInForm({
  next,
  callbackError,
}: {
  next: string;
  callbackError?: string;
}) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    loginAction,
    { error: "" },
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [googleError, setGoogleError] = useState("");

  const toCheckout = next.startsWith("/checkout");
  const registerHref = next
    ? `/register?next=${encodeURIComponent(next)}`
    : "/register";
  const error = state.error || googleError || callbackError;

  async function handleGoogle() {
    setGoogleError("");
    // Carries the return path through Google's round trip; the callback reads
    // it once and checks it again before using it.
    // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API isn't available in every browser we support.
    document.cookie = `${NEXT_PATH_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=600; samesite=lax`;

    const { protocol, hostname, port } = window.location;
    const host = hostname === "0.0.0.0" ? "localhost" : hostname;
    const origin = `${protocol}//${host}${port ? `:${port}` : ""}`;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/callback` },
    });
    if (oauthError) {
      setGoogleError("Google sign-in couldn't start. Please try again.");
    }
  }

  return (
    <AuthShell
      title="Sign in"
      intro={
        toCheckout
          ? "Sign in or create an account to place your order. Your cart is saved."
          : "Sign in to order, track deliveries and see past orders."
      }
    >
      {error && (
        <Alert tone="danger" title="Couldn't sign you in" role="alert">
          {error}
        </Alert>
      )}

      <form action={formAction} className="flex flex-col gap-3.5">
        <input type="hidden" name="next" value={next} />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <div className="flex flex-col gap-1">
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Link
            href="/forgot-password"
            className="focus-ring type-body-s-strong self-end rounded-sm py-2 text-fg-action hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <OrDivider>or</OrDivider>

      <Button
        type="button"
        variant="secondary"
        onClick={handleGoogle}
        className="w-full"
      >
        Continue with Google
      </Button>

      <p className="type-body-s mt-2 text-center text-fg-secondary">
        New to Bufer Feast?{" "}
        <Link
          href={registerHref}
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Create account
        </Link>
      </p>
      <p className="type-body-s text-center text-fg-secondary">
        Cook for events?{" "}
        <Link
          href="/signup"
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Become a vendor
        </Link>
      </p>
    </AuthShell>
  );
}
