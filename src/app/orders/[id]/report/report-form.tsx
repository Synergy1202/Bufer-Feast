"use client";

import { Mail, MessageCircle } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ds/alert";
import { buttonClasses } from "@/components/ds/button";
import { Checkbox } from "@/components/ds/checkbox";
import { Chip } from "@/components/ds/chip";
import { emailLink, whatsappLink } from "@/lib/order-status";

const PROBLEMS = [
  "Missing items",
  "Wrong items",
  "Temperature or quality",
  "Late",
  "Other",
] as const;

const icon = { size: 18, strokeWidth: 2, absoluteStrokeWidth: true } as const;

/**
 * There is no claims system yet, so the report goes to support as a ready-made
 * WhatsApp message or email that the customer sends themselves.
 */
export function ReportForm({
  reference,
  kitchenName,
  dishes,
}: {
  reference: string;
  kitchenName: string;
  dishes: { id: string; name: string }[];
}) {
  const [problem, setProblem] = useState<(typeof PROBLEMS)[number] | "">("");
  const [affected, setAffected] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState("");

  const ready = Boolean(problem && details.trim());
  const affectedNames = dishes
    .filter((dish) => affected.has(dish.id))
    .map((dish) => dish.name);

  const message = [
    `Problem report for order ${reference} (${kitchenName})`,
    `What went wrong: ${problem}`,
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
    <div className="flex flex-col gap-4">
      <p className="type-body-s text-fg-secondary">
        Order {reference} · {kitchenName}
      </p>

      <fieldset className="flex flex-col gap-2">
        <legend className="type-body-s-strong mb-2 text-fg">
          What went wrong?
        </legend>
        <div className="flex flex-wrap gap-2">
          {PROBLEMS.map((option) => (
            <Chip
              key={option}
              selected={problem === option}
              onClick={() => setProblem(option)}
            >
              {option}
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
          rows={4}
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder="For example: 6 bottles arrived warm"
          className="type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg outline-none placeholder:text-fg-tertiary focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]"
        />
      </div>

      <Alert tone="info" title="What happens next">
        Your report opens in WhatsApp or your email app, ready to send to Bufer
        Feast support. Add photos there: they help with quality problems.
        Support replies in the same conversation.
      </Alert>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        {ready ? (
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
              className={buttonClasses({
                variant: "secondary",
                className: "w-full sm:w-auto",
              })}
            >
              <Mail {...icon} aria-hidden />
              Send by email
            </a>
          </>
        ) : (
          <p className="type-body-s text-fg-secondary" role="status">
            Choose what went wrong and describe it to send your report.
          </p>
        )}
      </div>
    </div>
  );
}
