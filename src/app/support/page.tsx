import { Mail, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { CustomerPage } from "@/components/customer-page";
import { Alert } from "@/components/ds/alert";
import { Card } from "@/components/ds/card";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import { sessionStatus } from "@/lib/server/auth";
import { submitSupportRequest } from "./actions";
import { SupportSubmitButton } from "./support-submit-button";

export const metadata: Metadata = {
  title: "Support",
};

const SUBJECTS = [
  "Order issue",
  "Account or login issue",
  "Business name change",
  "Feature request",
  "Other",
];

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let userEmail = "";
  try {
    const status = await sessionStatus();
    userEmail = status?.user?.email || "";
  } catch (error) {
    console.error("Auth check failed on support page:", error);
  }

  const query = await searchParams;
  const sent = query.sent === "1";

  return (
    <CustomerPage title="Contact support" back={{ href: "/", label: "Home" }}>
      <p className="type-body-m -mt-2 text-fg-secondary">
        Have a question about an order, your account, or your business details?
        Send us a message and we&apos;ll get back to you.
      </p>

      {sent && (
        <Alert tone="success" title="Message sent" role="status">
          We received your request and will reply by email.
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px]">
        <Card className="md:p-6">
          <form action={submitSupportRequest} className="flex flex-col gap-4">
            <TextField
              label="Email address"
              name="email"
              type="email"
              required
              defaultValue={userEmail}
              autoComplete="email"
              placeholder="you@example.com"
              helper="We'll reply to this address."
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="support-subject" className="type-body-s-strong text-fg">
                Subject
              </label>
              <div className={`${fieldBoxClasses} border-line-strong`}>
                <select
                  id="support-subject"
                  name="subject"
                  required
                  defaultValue=""
                  className="type-body-m h-full w-full bg-transparent text-fg outline-none"
                >
                  <option value="" disabled>
                    Select a topic
                  </option>
                  {SUBJECTS.map((subject) => (
                    <option key={subject} value={subject}>
                      {subject}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="support-message" className="type-body-s-strong text-fg">
                Message
              </label>
              <textarea
                id="support-message"
                name="message"
                required
                rows={6}
                maxLength={4000}
                placeholder="Tell us what happened and include any order reference if you have one."
                className="type-body-m min-h-[160px] w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none transition-colors placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]"
              />
            </div>

            <div className="pt-1">
              <SupportSubmitButton />
            </div>
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 md:p-5">
            <h2 className="type-heading-s text-fg">Other ways to reach us</h2>
            <p className="type-body-s text-fg-secondary">
              For urgent delivery issues, WhatsApp is usually fastest.
            </p>
            <a
              href="https://wa.me/2349131246555"
              target="_blank"
              rel="noreferrer"
              className="focus-ring inline-flex min-h-14 w-full items-center justify-start gap-3 rounded-control border border-line-strong bg-surface px-4 py-3 text-fg hover:bg-quiet"
            >
              <MessageCircle size={20} className="shrink-0 text-fg-action" aria-hidden />
              <span className="flex min-w-0 flex-col text-left">
                <span className="type-body-s text-fg-secondary">WhatsApp</span>
                <span className="type-body-m-strong break-words">+234 913 124 6555</span>
              </span>
            </a>
            <a
              href="mailto:buferfeast@gmail.com"
              className="focus-ring inline-flex min-h-14 w-full items-center justify-start gap-3 rounded-control border border-line-strong bg-surface px-4 py-3 text-fg hover:bg-quiet"
            >
              <Mail size={20} className="shrink-0 text-fg-action" aria-hidden />
              <span className="flex min-w-0 flex-col text-left">
                <span className="type-body-s text-fg-secondary">Email</span>
                <span className="type-body-m-strong break-words">buferfeast@gmail.com</span>
              </span>
            </a>
          </Card>

          <Alert tone="info" title="Include useful details">
            For order issues, include the order reference and the kitchen name so
            we can find it quickly.
          </Alert>
        </div>
      </div>
    </CustomerPage>
  );
}
