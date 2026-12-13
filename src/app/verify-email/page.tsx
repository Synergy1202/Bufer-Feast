import type { Metadata } from "next";
import { EmailOtpVerification } from "@/components/email-otp-verification";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Confirm your email",
};

type VerifyEmailPageProps = {
  searchParams: Promise<{ type?: string; email?: string; next?: string }>;
};

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  const params = await searchParams;
  const type = params.type === "vendor" ? "vendor" : "customer";
  const email =
    typeof params.email === "string" ? params.email.trim().toLowerCase() : "";
  return (
    <EmailOtpVerification
      email={email}
      accountType={type}
      next={safeNextPath(params.next, "")}
    />
  );
}
