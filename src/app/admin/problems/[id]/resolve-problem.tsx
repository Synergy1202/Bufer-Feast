"use client";

import { useActionState, useId, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type ResolveState, resolveProblem } from "../actions";
import { keepTyping } from "../../keep-typing";

const fieldClass =
  "focus-ring type-body-m h-12 w-full rounded-control border border-line-strong bg-surface px-3.5 text-fg placeholder:text-fg-tertiary";

export function ResolveProblem({
  problemId,
  left,
  today,
  earliest,
}: {
  problemId: string;
  /** Naira still refundable on the order. */
  left: number;
  /** Today in Lagos, YYYY-MM-DD. */
  today: string;
  /** The payment date, YYYY-MM-DD. */
  earliest: string | null;
}) {
  const [state, action, pending] = useActionState<ResolveState, FormData>(resolveProblem, null);
  const [outcome, setOutcome] = useState<"refunded" | "no_refund">(left > 0 ? "refunded" : "no_refund");
  const name = useId();
  const amountId = useId();
  const dateId = useId();
  const referenceId = useId();
  const noteId = useId();

  if (state?.ok) {
    return (
      <Card className="flex flex-col gap-3 p-5">
        <h2 className="type-heading-s">Resolve</h2>
        <Alert tone="success" title={state.message} role="status" />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-s">Resolve</h2>
        <p className="type-body-s text-fg-secondary">
          Send any refund from the Paystack dashboard first. No money moves
          from this page. Your note is shown to the customer on their order.
        </p>
      </div>

      {state && !state.ok && <Alert tone="danger" title={state.message} role="alert" />}

      <form action={action} onSubmit={keepTyping(action)} className="flex flex-col gap-4">
        <input type="hidden" name="problemId" value={problemId} />
        <fieldset className="flex flex-col gap-2">
          <legend className="type-body-s-strong mb-1 text-fg">Outcome</legend>
          {(
            [
              ["refunded", "Refunded the customer", left > 0 ? `Up to ₦${left.toLocaleString("en-NG")}` : "Nothing left to refund"],
              ["no_refund", "No refund", "For example, the kitchen put it right"],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className="flex cursor-pointer items-start gap-3 rounded-control border border-line px-3.5 py-3 has-[:checked]:border-ink has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
            >
              <input
                type="radio"
                name="outcome"
                value={value}
                checked={outcome === value}
                disabled={value === "refunded" && left <= 0}
                onChange={() => setOutcome(value)}
                className="mt-1 accent-[var(--color-ink)]"
                aria-describedby={`${name}-${value}`}
              />
              <span className="flex flex-col">
                <span className="type-body-s-strong text-fg">{label}</span>
                <span id={`${name}-${value}`} className="type-caption text-fg-secondary">
                  {hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        {outcome === "refunded" && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor={amountId} className="type-body-s-strong text-fg">
                  Amount refunded (₦)
                </label>
                <input
                  id={amountId}
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max={left}
                  step="0.01"
                  required
                  className={fieldClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={dateId} className="type-body-s-strong text-fg">
                  Sent on
                </label>
                <input
                  id={dateId}
                  name="refundedOn"
                  type="date"
                  required
                  max={today}
                  min={earliest ?? undefined}
                  defaultValue={today}
                  className={fieldClass}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={referenceId} className="type-body-s-strong text-fg">
                Paystack refund reference (optional)
              </label>
              <input id={referenceId} name="reference" maxLength={100} autoComplete="off" className={fieldClass} />
            </div>
          </>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="type-body-s-strong text-fg">
            Note for the customer
          </label>
          <textarea
            id={noteId}
            name="note"
            required
            minLength={5}
            maxLength={1000}
            rows={3}
            placeholder={
              outcome === "refunded"
                ? "Sorry about this. We've refunded the affected dishes and spoken to the kitchen."
                : "The kitchen has put this right. Sorry for the trouble."
            }
            className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
          />
        </div>
        <Button type="submit" size="m" disabled={pending} className="self-start">
          {pending ? "Saving…" : "Resolve report"}
        </Button>
      </form>
    </Card>
  );
}
