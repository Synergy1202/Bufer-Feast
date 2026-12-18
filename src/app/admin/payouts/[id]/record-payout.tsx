"use client";

import { useActionState, useId } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type PayoutState, recordPayout } from "../actions";
import { keepTyping } from "../../keep-typing";

const fieldClass =
  "focus-ring type-body-m h-12 w-full rounded-control border border-line-strong bg-surface px-3.5 text-fg placeholder:text-fg-tertiary";

export function RecordPayout({
  vendorId,
  owed,
  today,
}: {
  vendorId: string;
  /** Naira the kitchen is still owed. */
  owed: number;
  /** Today in Lagos, YYYY-MM-DD. */
  today: string;
}) {
  const [state, action, pending] = useActionState<PayoutState, FormData>(recordPayout, null);
  const amountId = useId();
  const dateId = useId();
  const referenceId = useId();
  const noteId = useId();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-s">Record a payout</h2>
        <p className="type-body-s text-fg-secondary">
          Send the transfer from Bufer Feast's bank first, then record it
          here. No money moves from this page.
        </p>
      </div>

      {state && (
        <Alert tone={state.ok ? "success" : "danger"} title={state.message} role={state.ok ? "status" : "alert"} />
      )}

      {owed <= 0 && !state?.ok ? (
        <p className="type-body-s text-fg-secondary">
          This kitchen isn't owed anything right now. Payouts become due as
          its orders are delivered.
        </p>
      ) : (
        <form action={action} onSubmit={keepTyping(action)} key={state?.ok ? `done-${owed}` : "form"} className="flex flex-col gap-4">
          <input type="hidden" name="vendorId" value={vendorId} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={amountId} className="type-body-s-strong text-fg">
                Amount sent (₦)
              </label>
              <input
                id={amountId}
                name="amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                max={owed}
                step="0.01"
                required
                defaultValue={owed > 0 ? owed : undefined}
                aria-describedby={`${amountId}-helper`}
                className={fieldClass}
              />
              <p id={`${amountId}-helper`} className="type-caption text-fg-secondary">
                Up to ₦{owed.toLocaleString("en-NG")} owed
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={dateId} className="type-body-s-strong text-fg">
                Sent on
              </label>
              <input
                id={dateId}
                name="paidOn"
                type="date"
                required
                max={today}
                defaultValue={today}
                className={fieldClass}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={referenceId} className="type-body-s-strong text-fg">
              Bank transfer reference
            </label>
            <input
              id={referenceId}
              name="reference"
              required
              minLength={3}
              maxLength={100}
              autoComplete="off"
              className={fieldClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={noteId} className="type-body-s-strong text-fg">
              Note (optional)
            </label>
            <textarea
              id={noteId}
              name="note"
              maxLength={500}
              rows={2}
              placeholder="Deliveries up to Friday."
              className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
            />
            <p className="type-caption text-fg-secondary">The kitchen sees this note with the payout.</p>
          </div>
          <Button type="submit" size="m" disabled={pending} className="self-start">
            {pending ? "Saving…" : "Record payout"}
          </Button>
        </form>
      )}
    </Card>
  );
}
