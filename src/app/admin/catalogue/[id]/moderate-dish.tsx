"use client";

import { useActionState, useId } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type ModerationState, moderateDish } from "../actions";
import { keepTyping } from "../../keep-typing";

export function ModerateDish({
  menuId,
  stage,
  hiddenReason,
}: {
  menuId: string;
  /** live: can be hidden. hidden: hidden by an admin. draft: the vendor's own draft. */
  stage: "live" | "hidden" | "draft";
  hiddenReason: string | null;
}) {
  const [state, action, pending] = useActionState<ModerationState, FormData>(moderateDish, null);
  const reasonId = useId();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="type-heading-s">Moderation</h2>

      {state && (
        <Alert tone={state.ok ? "success" : "danger"} title={state.message} role={state.ok ? "status" : "alert"} />
      )}

      {stage === "live" && (
        <form action={action} onSubmit={keepTyping(action)} className="flex flex-col gap-4">
          <input type="hidden" name="intent" value="hide" />
          <input type="hidden" name="menuId" value={menuId} />
          <p className="type-body-s text-fg-secondary">
            Hiding takes the dish off the storefront straight away. Orders
            already placed aren't affected. The vendor sees your reason and
            can fix the dish and publish it again.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={reasonId} className="type-body-s-strong text-fg">
              Reason for the vendor
            </label>
            <textarea
              id={reasonId}
              name="reason"
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              placeholder="The photo shows a different dish. Please upload a photo of this dish."
              aria-describedby={`${reasonId}-helper`}
              className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
            />
            <p id={`${reasonId}-helper`} className="type-caption text-fg-secondary">
              Shown to the vendor exactly as written
            </p>
          </div>
          <Button type="submit" variant="danger" size="m" disabled={pending} className="self-start">
            {pending ? "Hiding…" : "Hide dish"}
          </Button>
        </form>
      )}

      {stage === "hidden" && (
        <form action={action} onSubmit={keepTyping(action)} className="flex flex-col gap-4">
          <input type="hidden" name="intent" value="restore" />
          <input type="hidden" name="menuId" value={menuId} />
          <div className="type-body-s flex flex-col gap-1 rounded-control bg-quiet p-3 text-fg-secondary">
            <span className="type-body-s-strong text-fg">Hidden from customers</span>
            {hiddenReason && <span>{hiddenReason}</span>}
          </div>
          <p className="type-body-s text-fg-secondary">
            The vendor can publish it again once it's fixed. Publish it
            yourself only if it was hidden by mistake.
          </p>
          <Button type="submit" variant="secondary" size="m" disabled={pending} className="self-start">
            {pending ? "Publishing…" : "Publish again"}
          </Button>
        </form>
      )}

      {stage === "draft" && (
        <p className="type-body-s text-fg-secondary">
          This is the vendor's draft, so customers can't see it. There's
          nothing to moderate until they publish it.
        </p>
      )}
    </Card>
  );
}
