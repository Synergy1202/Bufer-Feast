import {
  Mail,
  MessageSquare,
  Phone,
  PhoneCall,
  Search,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Accordion, AccordionItem } from "@/components/ds/accordion";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Chip } from "@/components/ds/chip";
import { ContactRow } from "@/components/ds/contact-row";
import { StatusBadge } from "@/components/ds/status-badge";
import { TextField, fieldBoxClasses } from "@/components/ds/text-field";
import { adminClient } from "@/lib/server/admin";
import { authClient, sessionStatus } from "@/lib/server/auth";
import { submitSupportRequest } from "./actions";
import { SupportSubmitButton } from "./support-submit-button";

export const dynamic = "force-dynamic";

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

const chips = [
  "Where is my order?",
  "Refund timing",
  "Change or cancel",
  "Allergies",
  "Payment failed",
];

type SupportRequestRow = {
  id: string;
  subject: string | null;
  message: string | null;
  status: string | null;
  created_at: string;
};

function shortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function shortRef(id: string) {
  return id.slice(0, 8).toUpperCase();
}

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let userEmail = "";
  let firstName = "there";
  let requests: SupportRequestRow[] = [];
  let requestsError = "";

  try {
    const status = await sessionStatus();
    userEmail = status?.user?.email || "";
    const emailName = userEmail.split("@")[0]?.replace(/[._-]+/g, " ").trim();
    if (emailName) firstName = emailName.split(/s+/)[0] || "there";
    if (status.user) {
      const supabase = await authClient();
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", status.user.id)
        .maybeSingle();
      const raw = profile?.full_name?.trim();
      if (raw) firstName = raw.split(/s+/)[0] || firstName;

      if (userEmail) {
        const { data, error } = await adminClient()
          .from("support_requests")
          .select("id, subject, message, status, created_at")
          .eq("email", userEmail)
          .order("created_at", { ascending: false })
          .limit(10);
        if (error) requestsError = error.message;
        requests = (data ?? []) as SupportRequestRow[];
      }
    }
  } catch (error) {
    console.error("Support page load failed:", error);
  }

  const query = await searchParams;
  const sent = query.sent === "1";
  const openRequest = requests.find((r) => (r.status || "open") === "open") ?? null;
  const pastRequests = requests.filter((r) => r.id !== openRequest?.id);

  return (
    <div className="bg-canvas text-fg">
      <div className="page-enter mx-auto max-w-[1200px] px-4 py-6 md:px-6 md:py-10">
        <section className="mb-6 rounded-panel bg-sunken px-6 py-8 md:px-10 md:py-10">
          <h1 className="type-display-l text-fg">How can we help, {firstName}?</h1>
          <p className="type-body-m mt-3 max-w-[640px] text-fg-secondary">
            Get help with orders, account issues, and delivery questions. Messages you send here are saved to Supabase.
          </p>
          <div className="relative mt-5 max-w-[720px]">
            <Search
              size={16}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-tertiary"
            />
            <input
              type="search"
              aria-label="Search help"
              placeholder="Search help: refunds, delivery, allergies."
              className={`${fieldBoxClasses} h-12 border-line-strong bg-surface pl-10 type-body-s`}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <Chip key={chip} size="compact" className="h-8 border-line bg-surface text-fg hover:border-line-strong">
                {chip}
              </Chip>
            ))}
          </div>
        </section>

        {sent && (
          <div className="mb-5">
            <Alert tone="success" title="Message sent" role="status">
              We received your request and saved it to Supabase.
            </Alert>
          </div>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,66fr)_minmax(0,34fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            {openRequest && (
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="type-heading-s text-fg">Your open request</h2>
                    <p className="type-caption mt-1 text-fg-tertiary">#{shortRef(openRequest.id)}</p>
                  </div>
                  <StatusBadge status="Pending review" label="Open" className="h-5 pr-2 pl-1.5" />
                </div>
                <p className="type-body-s-strong mt-3 text-fg">{openRequest.subject || "Support request"}</p>
                <p className="type-caption mt-1 text-fg-tertiary">Received {shortDate(openRequest.created_at)}</p>
                {openRequest.message && (
                  <div className="mt-4 rounded-control bg-sunken p-3.5">
                    <p className="type-caption text-fg-tertiary">Your message</p>
                    <p className="type-body-s mt-1.5 whitespace-pre-line text-fg">{openRequest.message}</p>
                  </div>
                )}
                <div className="mt-4 flex items-center gap-4">
                  <a href="#message-support" className="inline-flex">
                    <Button variant="secondary" size="m" className="h-9">Send another message</Button>
                  </a>
                  <Link href="/orders" className="focus-ring type-body-s rounded-control text-action hover:underline">
                    View orders
                  </Link>
                </div>
              </Card>
            )}

            <div className="flex flex-col gap-4 rounded-card bg-action-subtle p-5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-3">
                  <MessageSquare size={18} className="mt-0.5 shrink-0 text-action" aria-hidden />
                  <div>
                    <p className="type-body-s-strong text-fg">Problem with an order?</p>
                    <p className="type-caption mt-1 text-fg-secondary">
                      Missing or wrong items, temperature or quality, late delivery. Choose the order and report it from the order page.
                    </p>
                  </div>
                </div>
              </div>
              <Link href="/orders" className="self-start sm:self-center">
                <Button variant="secondary" size="m" className="h-9 border-ink bg-ink text-fg-inverse hover:bg-ink/90">
                  Go to orders
                </Button>
              </Link>
            </div>

            <Card className="p-5">
              <h2 className="type-heading-s mb-1 text-fg">Common questions</h2>
              <Accordion>
                <AccordionItem title="When will I get my refund?" defaultOpen>
                  Once a refund is approved we send it to the payment provider. It returns to your original payment
                  method; the exact timing depends on your bank and the provider.
                </AccordionItem>
                <AccordionItem title="When does the vendor confirm my order?">
                  Vendors review incoming orders in their dashboard. You'll see the status change on your order page.
                </AccordionItem>
                <AccordionItem title="Can I change or cancel an order?">
                  Contact support as early as possible with your order reference. What's possible depends on whether the vendor has started preparing it.
                </AccordionItem>
                <AccordionItem title="How do I tell the vendor about allergies?">
                  Add allergy notes at checkout and include them in your order details.
                </AccordionItem>
                <AccordionItem title="My payment failed but my bank shows a debit">
                  Held debits can release automatically. If it hasn't, send support the transaction reference and order details.
                </AccordionItem>
                <AccordionItem title="Do you deliver to my area?">
                  Available vendors depend on your location and date. Use the kitchen search to see who can deliver to you.
                </AccordionItem>
              </Accordion>
            </Card>

            <Card id="message-support" className="p-5">
              <h2 className="type-heading-s text-fg">Message support</h2>
              <p className="type-body-s mt-1 text-fg-secondary">
                For order issues, include the order reference and kitchen name so we can find it quickly.
              </p>
              <form action={submitSupportRequest} className="mt-4 flex flex-col gap-4">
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
                  <label htmlFor="support-subject" className="type-body-s-strong text-fg">Subject</label>
                  <div className={`${fieldBoxClasses} border-line-strong`}>
                    <select
                      id="support-subject"
                      name="subject"
                      required
                      defaultValue=""
                      className="type-body-m h-full w-full bg-transparent text-fg outline-none"
                    >
                      <option value="" disabled>Select a topic</option>
                      {SUBJECTS.map((subject) => (
                        <option key={subject} value={subject}>{subject}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="support-message" className="type-body-s-strong text-fg">Message</label>
                  <textarea
                    id="support-message"
                    name="message"
                    required
                    rows={5}
                    maxLength={4000}
                    placeholder="Tell us what happened and include any order reference if you have one."
                    className="type-body-m min-h-[140px] w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none transition-colors placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]"
                  />
                </div>
                <div className="pt-1">
                  <SupportSubmitButton />
                </div>
              </form>
            </Card>

            {requestsError ? (
              <Alert tone="warning" title="Couldn't load your messages" role="status">{requestsError}</Alert>
            ) : pastRequests.length > 0 ? (
              <Card className="p-5">
                <h2 className="type-heading-s text-fg">Previous messages</h2>
                <div className="mt-4 divide-y divide-line">
                  {pastRequests.map((request) => (
                    <div key={request.id} className="py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="type-body-s-strong text-fg">{request.subject || "Support request"}</p>
                        <StatusBadge
                          status={(request.status || "open") === "open" ? "Pending review" : "Delivered"}
                          label={(request.status || "open") === "open" ? "Open" : "Closed"}
                          className="h-5 pr-2 pl-1.5"
                        />
                      </div>
                      <p className="type-caption mt-1 text-fg-tertiary">{shortDate(request.created_at)}</p>
                      {request.message && <p className="type-body-s mt-2 whitespace-pre-line text-fg-secondary">{request.message}</p>}
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </div>

          <div className="flex flex-col gap-5">
            <Card className="p-4">
              <h2 className="type-heading-s mb-3 text-fg">Contact us</h2>
              <div className="flex flex-col gap-2.5">
                <ContactRow icon={MessageSquare} title="Message support" meta="Replies by email after your message is saved" href="#message-support" />
                <ContactRow icon={Phone} title="WhatsApp" meta="+234 913 124 6555" href="https://wa.me/2349131246555" />
                <ContactRow icon={PhoneCall} title="Call us" meta="For urgent delivery issues" href="tel:+2349131246555" />
                <ContactRow icon={Mail} title="Email" meta="buferfeast@gmail.com" href="mailto:buferfeast@gmail.com" />
              </div>
            </Card>

            <Card className="p-4">
              <h2 className="type-heading-s mb-1 text-fg">What's stored in Supabase</h2>
              <div className="type-body-s mt-2 flex flex-col gap-2 text-fg-secondary">
                <p>Support messages are stored in <span className="type-body-s-strong text-fg">support_requests</span> (email, subject, message, status, created_at).</p>
                <p>Account details come from <span className="type-body-s-strong text-fg">profiles</span> and <span className="type-body-s-strong text-fg">saved_addresses</span>.</p>
                <p>Orders come from <span className="type-body-s-strong text-fg">orders</span>.</p>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
