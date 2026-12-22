"use client";

import { useActionState, useId } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type RefundState, recordRefund } from "../actions";
import { keepTyping } from "../../keep-typing";

const fieldClass =
  "focus-ring type-body-m h-12 w-full rounded-control border border-line-strong bg-surface px-3.5 text-fg placeholder:text-fg-tertiary";

export function RecordRefund({
  orderId,
  left,
  suggested,
  today,
  earliest,
}: {
  orderId: string;
  /** Naira still refundable: paid less refunds already recorded. */
  left: number;
  /** Prefilled amount: what's left on a cancelled order, otherwise empty. */
  suggested: number | null;
  /** Today's date in Lagos, YYYY-MM-DD. */
  today: string;
  /** The payment date, YYYY-MM-DD: a refund can't be earlier. */
  earliest: string | null;
}) {
  const [state, action, pending] = useActionState<RefundState, FormData>(recordRefund, null);
  const amountId = useId();
  const dateId = useId();
  const referenceId = useId();
  const reasonId = useId();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-s">Record a refund</h2>
        <p className="type-body-s text-fg-secondary">
          Send the refund from the Paystack dashboard first, then record it
          here. No money moves from this page; the record shows in Financials
          and on the customer's order.
        </p>
      </div>

      {state && (
        <Alert tone={state.ok ? "success" : "danger"} title={state.message} role={state.ok ? "status" : "alert"} />
      )}

      <form action={action} onSubmit={keepTyping(action)} key={state?.ok ? `done-${left}` : "form"} className="flex flex-col gap-4">
        <input type="hidden" name="orderId" value={orderId} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={amountId} className="type-body-s-strong text-fg">
              Amount (₦)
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
              defaultValue={suggested ?? undefined}
              aria-describedby={`${amountId}-helper`}
              className={fieldClass}
            />
            <p id={`${amountId}-helper`} className="type-caption text-fg-secondary">
              Up to ₦{left.toLocaleString("en-NG")}
            </p>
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
          <input
            id={referenceId}
            name="reference"
            maxLength={100}
            autoComplete="off"
            className={fieldClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={reasonId} className="type-body-s-strong text-fg">
            Reason
          </label>
          <textarea
            id={reasonId}
            name="reason"
            required
            minLength={5}
            maxLength={1000}
            rows={3}
            placeholder="Kitchen cancelled: couldn't cater for 40 guests on the day."
            className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
          />
        </div>
        <Button type="submit" variant="secondary" size="m" disabled={pending} className="self-start">
          {pending ? "Saving…" : "Record refund"}
        </Button>
      </form>
    </Card>
  );
}
