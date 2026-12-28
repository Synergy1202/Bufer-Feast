import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authClient, verifiedCustomer } from "@/lib/server/auth";
import { ApplyForm } from "./apply-form";
import { SignedInNotice } from "./signed-in-notice";

export const metadata: Metadata = { title: "Become a vendor" };

/** Who's signed in, if anyone; null when signed out or auth is unavailable. */
async function signedInAccount() {
  try {
    const user = await verifiedCustomer();
    if (!user) return null;
    const { data: profile } = await (await authClient())
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    return { email: user.email, role: (profile?.role as string | null) ?? "customer" };
  } catch {
    return null;
  }
}

export default async function VendorSignupPage() {
  const account = await signedInAccount();
  // Vendors already have an application: the vendor area shows its status.
  if (account?.role === "vendor") redirect("/vendor/dashboard");

  return (
    <div className="flex-1 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-6 md:py-10">
        <div className="flex flex-col gap-1">
          <h1 className="type-heading-l text-fg">
            Become a Bufer Feast vendor
          </h1>
          <p className="type-body-m text-fg-secondary">
            Apply in five short steps. Have a valid ID ready; your CAC certificate is optional.
          </p>
        </div>
        {account ? <SignedInNotice email={account.email} /> : <ApplyForm />}
      </div>
    </div>
  );
}
