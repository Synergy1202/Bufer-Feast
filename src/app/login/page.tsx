import type { Metadata } from "next";
import { safeNextPath } from "@/lib/safe-redirect";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Sign in",
};

const CALLBACK_ERRORS: Record<string, string> = {
  invalid_confirmation_link:
    "That sign-in link isn't valid. Please sign in again.",
  confirmation_failed: "We couldn't finish signing you in. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = safeNextPath(query.redirect, "");
  const callbackError =
    typeof query.error === "string" ? CALLBACK_ERRORS[query.error] : undefined;

  return <SignInForm next={next} callbackError={callbackError} />;
}
