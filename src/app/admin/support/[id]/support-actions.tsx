"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { Alert } from "@/components/ds/alert";
import { Button, buttonClasses } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { type SupportState, updateSupportRequest } from "../actions";
import { keepTyping } from "../../keep-typing";

export function SupportActions({
  requestId,
  open,
  replyHref,
}: {
  requestId: string;
  open: boolean;
  /** mailto: link, or null when the message has no usable email. */
  replyHref: string | null;
}) {
  const [state, action, pending] = useActionState<SupportState, FormData>(updateSupportRequest, null);
  const form = useRef<HTMLFormElement>(null);
  const noteId = useId();
  const hintId = useId();

  useEffect(() => {
    if (state?.ok) form.current?.reset();
  }, [state]);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="type-heading-s">{open ? "Answer this message" : "Closed"}</h2>
        <p className="type-body-s text-fg-secondary">
          {open
            ? "Reply from your email, then close the message here. Nothing is sent to the sender from this page."
            : "Open it again if the sender writes back or it needs more work."}
        </p>
      </div>

      {replyHref && open && (
        <a href={replyHref} className={buttonClasses({ variant: "secondary", size: "m", className: "self-start" })}>
          Reply by email
        </a>
      )}

      {state && (
        <Alert tone={state.ok ? "success" : "danger"} title={state.message} role={state.ok ? "status" : "alert"} />
      )}

      <form ref={form} action={action} onSubmit={keepTyping(action)} className="flex flex-col gap-3">
        <input type="hidden" name="requestId" value={requestId} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="type-body-s-strong text-fg">
            Note for admins {open ? "(optional when closing)" : "(optional)"}
          </label>
          <textarea
            id={noteId}
            name="note"
            rows={3}
            maxLength={1000}
            aria-describedby={hintId}
            placeholder={open ? "Replied by email and changed the address on their next order." : "The customer wrote back about…"}
            className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
          />
          <span id={hintId} className="type-caption text-fg-secondary">
            Only admins see notes. They're kept in the message's history.
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="intent" value={open ? "close" : "reopen"} disabled={pending} size="m" variant={open ? "primary" : "secondary"}>
            {pending ? "Saving…" : open ? "Close message" : "Open again"}
          </Button>
          <Button type="submit" name="intent" value="note" disabled={pending} size="m" variant="secondary">
            Add note only
          </Button>
        </div>
      </form>
    </Card>
  );
}
