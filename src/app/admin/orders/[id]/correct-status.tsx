"use client";

import { useActionState, useId } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type CorrectionState, correctOrderStatus } from "../actions";
import { CORRECTABLE_STATUSES, STATUS_NAMES } from "../statuses";
import { keepTyping } from "../../keep-typing";

export function CorrectStatus({
  orderId,
  current,
}: {
  orderId: string;
  current: string;
}) {
  const [state, action, pending] = useActionState<CorrectionState, FormData>(
    correctOrderStatus,
    null,
  );
  const statusId = useId();
  const reasonId = useId();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-s">Correct the status</h2>
        <p className="type-body-s text-fg-secondary">
          For when the kitchen or delivery partner couldn't update it. Only
          the status changes: nobody is messaged, no money is refunded and the
          delivery partner isn't told.
        </p>
      </div>

      {state && (
        <Alert
          tone={state.ok ? "success" : "danger"}
          title={state.message}
          role={state.ok ? "status" : "alert"}
        />
      )}

      <form
        action={action}
        onSubmit={keepTyping(action)}
        // A new key after each success clears the fields.
        key={state?.ok ? `done-${current}` : "form"}
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="current" value={current} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={statusId} className="type-body-s-strong text-fg">
            New status
          </label>
          <select
            id={statusId}
            name="status"
            required
            defaultValue=""
            className="focus-ring type-body-m h-12 rounded-control border border-line-strong bg-surface px-3 text-fg"
          >
            <option value="" disabled>
              Choose a status
            </option>
            {CORRECTABLE_STATUSES.filter((status) => status !== current).map(
              (status) => (
                <option key={status} value={status}>
                  {STATUS_NAMES[status]}
                </option>
              ),
            )}
          </select>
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
            placeholder="Partner app shows delivered at 13:04; confirmed by phone with the rider."
            aria-describedby={`${reasonId}-helper`}
            className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
          />
          <p id={`${reasonId}-helper`} className="type-caption text-fg-secondary">
            Saved in the action history with your name and the time.
          </p>
        </div>
        <Button type="submit" variant="secondary" size="m" disabled={pending} className="self-start">
          {pending ? "Saving…" : "Correct status"}
        </Button>
      </form>
    </Card>
  );
}
