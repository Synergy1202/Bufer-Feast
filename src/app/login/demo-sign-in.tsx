import Link from "next/link";
import { buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { resetDemo, signInAsDemo, signOutDemo } from "@/lib/demo/actions";
import { demoDb } from "@/lib/demo/db";
import { DEMO_ACCOUNTS, DEMO_IDS } from "@/lib/demo/seed";
import { demoUserId } from "@/lib/demo/session";

/** Replaces the sign-in form in demo mode: pick an account, no password. */
export async function DemoSignIn({ next, wasReset }: { next: string; wasReset: boolean }) {
  const current = await demoUserId();
  const users = demoDb().read("users");
  const profiles = demoDb().read("profiles");
  const featured = new Set<string>(DEMO_ACCOUNTS.map((account) => account.id));
  const created = users
    .filter((user) => !featured.has(user.id as string))
    // Sample people who only exist to fill the lists.
    .filter((user) => user.id !== DEMO_IDS.customer2 && user.id !== DEMO_IDS.vendor3)
    .map((user) => {
      const profile = profiles.find((row) => row.id === user.id);
      const role = profile?.role === "vendor" ? "Vendor" : profile?.role === "admin" ? "Admin" : "Customer";
      return {
        id: user.id as string,
        label: `${role}, created in this demo`,
        name: (profile?.business_name ?? profile?.full_name ?? user.email) as string,
        note: user.email as string,
      };
    });

  const accounts = [...DEMO_ACCOUNTS, ...created];

  return (
    <div className="flex-1 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-5 px-4 py-6 md:py-10">
        <div className="flex flex-col gap-2">
          <StatusBadge status="Demo data" />
          <h1 className="type-heading-l text-fg">Sign in to the demo</h1>
          <p className="type-body-m text-fg-secondary">
            Everything here is sample data kept on this computer. Pick an
            account to see the app as that person. No password needed, and
            nothing reaches Supabase, Paystack or Shipbubble.
          </p>
          {wasReset && (
            <p role="status" className="type-body-s-strong text-success">
              The demo was reset to its original sample data.
            </p>
          )}
        </div>

        <ul className="flex flex-col gap-3">
          {accounts.map((account) => (
            <li key={account.id}>
              <form action={signInAsDemo}>
                <input type="hidden" name="account_id" value={account.id} />
                <input type="hidden" name="next" value={next} />
                <Card className="flex flex-col gap-3 sm:flex-row sm:items-center md:p-5">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="type-body-s text-fg-secondary">{account.label}</span>
                    <span className="type-body-m-strong text-fg">{account.name}</span>
                    <span className="type-body-s text-fg-secondary">{account.note}</span>
                  </div>
                  <button
                    type="submit"
                    className={buttonClasses({
                      variant: account.id === current ? "secondary" : "primary",
                      size: "m",
                      className: "sm:shrink-0",
                    })}
                  >
                    {account.id === current ? "Signed in" : "Sign in"}
                  </button>
                </Card>
              </form>
            </li>
          ))}
        </ul>

        <Card className="flex flex-col gap-3 md:p-5">
          <h2 className="type-heading-s text-fg">Try the sign-up flows</h2>
          <p className="type-body-m text-fg-secondary">
            New accounts are signed in straight away (there's no email to
            confirm) and appear in the list above. A new vendor application
            waits for the admin to approve it.
            {current && " Sign out first to try them."}
          </p>
          <div className="flex flex-wrap gap-2">
            {current ? (
              <form action={signOutDemo}>
                <button type="submit" className={buttonClasses({ variant: "secondary", size: "m" })}>
                  Sign out
                </button>
              </form>
            ) : (
              <>
                <Link href="/register" className={buttonClasses({ variant: "secondary", size: "m" })}>
                  Create a customer account
                </Link>
                <Link href="/signup" className={buttonClasses({ variant: "secondary", size: "m" })}>
                  Apply as a vendor
                </Link>
              </>
            )}
            <form action={resetDemo}>
              <button type="submit" className={buttonClasses({ variant: "ghost", size: "m" })}>
                Reset all demo data
              </button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
