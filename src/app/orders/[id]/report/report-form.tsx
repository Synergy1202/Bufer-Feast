"use client";

import { Mail, MessageCircle } from "lucide-react";
import { useActionState, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Checkbox } from "@/components/ds/checkbox";
import { Chip } from "@/components/ds/chip";
import { emailLink, whatsappLink } from "@/lib/order-status";
import { type ReportState, reportProblem } from "./actions";

// Keys match order_problems.kind; labels match PROBLEM_KINDS on the server.
const PROBLEMS = [
  ["missing_items", "Missing items"],
  ["wrong_items", "Wrong items"],
  ["quality", "Temperature or quality"],
  ["late", "Late"],
  ["other", "Other"],
] as const;
type Problem = (typeof PROBLEMS)[number][0];

const icon = { size: 18, strokeWidth: 2, absoluteStrokeWidth: true } as const;

/**
 * "save": the report is saved for Bufer Feast's team to resolve, and the
 * customer sees the outcome on their order. "send": where reports can't be
 * saved yet (the database update hasn't run), it opens a ready-made WhatsApp
 * message or email for the customer to send to support.
 */
export function ReportForm({
  mode,
  orderId,
  reference,
  kitchenName,
  dishes,
}: {
  mode: "save" | "send";
  orderId: string;
  reference: string;
  kitchenName: string;
  dishes: { id: string; name: string }[];
}) {
  const [problem, setProblem] = useState<Problem | "">("");
  const [affected, setAffected] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState("");
  const [state, action, pending] = useActionState<ReportState, FormData>(reportProblem, null);

  const ready = Boolean(problem && details.trim());
  const affectedNames = dishes.filter((dish) => affected.has(dish.id)).map((dish) => dish.name);
  const problemLabel = PROBLEMS.find(([key]) => key === problem)?.[1] ?? "";

  const message = [
    `Problem report for order ${reference} (${kitchenName})`,
    `What went wrong: ${problemLabel}`,
    affectedNames.length ? `Dishes affected: ${affectedNames.join(", ")}` : "",
    `Details: ${details.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");

  function toggle(id: string) {
    setAffected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="kind" value={problem} />
      {affectedNames.map((name) => (
        <input key={name} type="hidden" name="dish" value={name} />
      ))}

      <p className="type-body-s text-fg-secondary">
        Order {reference} · {kitchenName}
      </p>

      {state?.error && <Alert tone="danger" title={state.error} role="alert" />}

      <fieldset className="flex flex-col gap-2">
        <legend className="type-body-s-strong mb-2 text-fg">What went wrong?</legend>
        <div className="flex flex-wrap gap-2">
          {PROBLEMS.map(([key, label]) => (
            <Chip key={key} selected={problem === key} onClick={() => setProblem(key)}>
              {label}
            </Chip>
          ))}
        </div>
      </fieldset>

      {dishes.length > 0 && (
        <fieldset className="flex flex-col rounded-card border border-line bg-surface px-4 py-2">
          <legend className="sr-only">Dishes affected</legend>
          <p className="type-body-s-strong pt-2 text-fg" aria-hidden>
            Dishes affected (optional)
          </p>
          {dishes.map((dish) => (
            <Checkbox
              key={dish.id}
              checked={affected.has(dish.id)}
              onChange={() => toggle(dish.id)}
              label={<span className="type-body-m text-fg">{dish.name}</span>}
            />
          ))}
        </fieldset>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="report-details" className="type-body-s-strong text-fg">
          Describe the problem
        </label>
        <textarea
          id="report-details"
          name="details"
          rows={4}
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder="For example: 6 bottles arrived warm"
          className="type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]"
        />
      </div>

      <Alert tone="info" title="What happens next">
        {mode === "save"
          ? "The Bufer Feast team reviews your report and may contact you. You'll see the outcome, including any refund, on your order. Have photos? Send them to support on WhatsApp with your order reference."
          : "Your report opens in WhatsApp or your email app, ready to send to Bufer Feast support. Add photos there: they help with quality problems. Support replies in the same conversation."}
      </Alert>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        {mode === "save" ? (
          <Button type="submit" disabled={!ready || pending} className="w-full sm:w-auto">
            {pending ? "Sending…" : "Send report"}
          </Button>
        ) : ready ? (
          <>
            <a
              href={whatsappLink(message)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ className: "w-full sm:w-auto" })}
            >
              <MessageCircle {...icon} aria-hidden />
              Send on WhatsApp
            </a>
            <a
              href={emailLink(`Problem with order ${reference}`, message)}
              className={buttonClasses({ variant: "secondary", className: "w-full sm:w-auto" })}
            >
              <Mail {...icon} aria-hidden />
              Send by email
            </a>
          </>
        ) : null}
        {!ready && (
          <p className="type-body-s text-fg-secondary" role="status">
            Choose what went wrong and describe it to send your report.
          </p>
        )}
      </div>
    </form>
  );
}
