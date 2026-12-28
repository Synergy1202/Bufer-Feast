import type { Metadata } from "next";
import { safeNextPath } from "@/lib/safe-redirect";
import { RegisterForm } from "./register-form";
import { remainingWelcomeSlots } from "@/lib/server/marketing";

export const metadata: Metadata = {
  title: "Create account",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const referralCode = typeof query.ref === "string" ? query.ref.slice(0, 32).toUpperCase() : "";
  const welcomeSlots = await remainingWelcomeSlots();
  return <RegisterForm next={safeNextPath(query.next, "")} referralCode={referralCode} welcomeSlots={welcomeSlots} />;
}
