"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import {
  type ReactNode,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Checkbox } from "@/components/ds/checkbox";
import { chipClasses } from "@/components/ds/chip";
import { type DecisionState, decideVendor } from "../actions";
import { keepTyping } from "../../keep-typing";

type Intent = "approve" | "reject" | "changes" | "suspend" | "reinstate";

const CHECKS = [
  "ID is readable and matches the owner's name",
  "CAC certificate matches the business (if provided)",
  "Bank account name matches the business or owner (if provided)",
  "Kitchen location looks right",
  "Phone number and business details look genuine",
] as const;
const MIN_CHECKS = 3;

export function VendorDecisions({
  userId,
  name,
  stage,
  changeOptions,
}: {
  userId: string;
  name: string;
  /** pending: can be decided. waiting: changes requested. approved: can be suspended. suspended: can be reinstated. closed: no decisions left. */
  stage: "pending" | "waiting" | "approved" | "suspended" | "closed";
  changeOptions: { value: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<DecisionState, FormData>(
    decideVendor,
    null,
  );
  const [open, setOpen] = useState<Intent | null>(null);
  const [checked, setChecked] = useState<boolean[]>(() => CHECKS.map(() => false));
  const canApprove = checked.filter(Boolean).length >= MIN_CHECKS;

  // Close the dialog once the server accepts the decision.
  useEffect(() => {
    if (state?.ok) setOpen(null);
  }, [state]);

  const dialogProps = { open, onClose: () => setOpen(null), action, pending, userId };

  return (
    <Card className="flex flex-col gap-4 p-5">
      <h2 className="type-heading-s">Decision</h2>

      {state && !open && (
        <Alert tone={state.ok ? "success" : "danger"} title={state.message} role="status" />
      )}

      {(stage === "pending" || stage === "waiting") && (
        <>
          <fieldset className="flex flex-col">
            <legend className="type-body-s-strong mb-1 text-fg">
              Verification checklist
            </legend>
            {CHECKS.map((label, index) => (
              <Checkbox
                key={label}
                label={label}
                checked={checked[index]}
                onChange={(event) => {
                  const value = event.currentTarget.checked;
                  setChecked((current) =>
                    current.map((item, at) => (at === index ? value : item)),
                  );
                }}
              />
            ))}
            <p className="type-caption mt-1 text-fg-secondary">
              Ticks aren't saved. Tick at least {MIN_CHECKS} of {CHECKS.length} checks to approve.
            </p>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Button
              size="m"
              disabled={!canApprove || pending}
              onClick={() => setOpen("approve")}
            >
              Approve
            </Button>
            {stage === "pending" ? (
              <Button
                variant="secondary"
                size="m"
                disabled={pending}
                onClick={() => setOpen("changes")}
              >
                Request changes
              </Button>
            ) : (
              <p className="type-body-s rounded-control bg-quiet p-3 text-fg-secondary">
                Waiting for the vendor to send new files. You can still
                approve or reject.
              </p>
            )}
            <Button
              variant="danger"
              size="m"
              disabled={pending}
              onClick={() => setOpen("reject")}
            >
              Reject
            </Button>
          </div>
        </>
      )}

      {stage === "approved" && (
        <>
          <p className="type-body-s text-fg-secondary">
            This kitchen is verified. Suspend it if it breaks the vendor
            terms; it closes to new orders straight away.
          </p>
          <Button
            variant="danger"
            size="m"
            disabled={pending}
            onClick={() => setOpen("suspend")}
          >
            Suspend vendor
          </Button>
        </>
      )}

      {stage === "suspended" && (
        <>
          <p className="type-body-s text-fg-secondary">
            This vendor is suspended and closed to new orders. Reinstate them to
            let them open the kitchen again.
          </p>
          <Button
            size="m"
            disabled={pending}
            onClick={() => setOpen("reinstate")}
          >
            Undo suspension
          </Button>
        </>
      )}

      {stage === "closed" && (
        <p className="type-body-s text-fg-secondary">
          No decisions are left to make on this application.
        </p>
      )}

      <DecisionDialog
        {...dialogProps}
        intent="approve"
        title={`Approve ${name}?`}
        submitLabel="Approve vendor"
        error={open === "approve" ? state : null}
      >
        <p>
          The vendor can sign in to their workspace. Their kitchen stays
          closed to customers until they open it there.
        </p>
      </DecisionDialog>

      <DecisionDialog
        {...dialogProps}
        intent="changes"
        title={`Request changes from ${name}`}
        submitLabel="Send request"
        error={open === "changes" ? state : null}
      >
        <p>
          The vendor sees your comment and can upload new files. Their
          application stays hidden from customers.
        </p>
        <ChangeItems options={changeOptions} />
        <Comment
          label="Comment to vendor"
          helper="Shown to the vendor exactly as written"
          placeholder="The ID photo is blurred. Please upload a clearer photo of the front of your ID."
        />
      </DecisionDialog>

      <DecisionDialog
        {...dialogProps}
        intent="reject"
        tone="danger"
        title={`Reject ${name}?`}
        submitLabel="Reject application"
        error={open === "reject" ? state : null}
      >
        <p>The vendor can't apply again with this account.</p>
        <Comment
          label="Reason"
          helper="Shown to the vendor exactly as written"
          placeholder="Explain why the application can't be approved."
        />
      </DecisionDialog>

      <DecisionDialog
        {...dialogProps}
        intent="suspend"
        tone="danger"
        title={`Suspend ${name}?`}
        submitLabel="Suspend vendor"
        error={open === "suspend" ? state : null}
      >
        <p>
          The kitchen closes to new orders and the vendor can't open it again.
          Orders already placed are not cancelled.
        </p>
        <Comment
          label="Reason"
          helper="Saved with the suspension and shown to the vendor"
          placeholder="Explain why the vendor is being suspended."
        />
      </DecisionDialog>

      <DecisionDialog
        {...dialogProps}
        intent="reinstate"
        title={`Undo suspension for ${name}?`}
        submitLabel="Reinstate vendor"
        error={open === "reinstate" ? state : null}
      >
        <p>
          The vendor returns to verified status and can open their kitchen to new
          orders again.
        </p>
        <Comment
          label="Reason"
          helper="Saved in the action history"
          placeholder="Explain why the suspension is being lifted."
        />
      </DecisionDialog>
    </Card>
  );
}

function DecisionDialog({
  intent,
  open,
  onClose,
  action,
  pending,
  userId,
  title,
  submitLabel,
  tone = "default",
  error,
  children,
}: {
  intent: Intent;
  open: Intent | null;
  onClose: () => void;
  action: (formData: FormData) => void;
  pending: boolean;
  userId: string;
  title: string;
  submitLabel: string;
  tone?: "default" | "danger";
  error: DecisionState;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const isOpen = open === intent;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(520px,calc(100vw-32px))] rounded-panel bg-surface p-6 text-fg shadow-overlay backdrop:bg-ink/40"
    >
      {isOpen && (
        <form action={action} onSubmit={keepTyping(action)} className="flex flex-col gap-4">
          <input type="hidden" name="intent" value={intent} />
          <input type="hidden" name="userId" value={userId} />
          <h2 id={titleId} className="type-heading-m text-fg">
            {title}
          </h2>
          <div className="type-body-m flex flex-col gap-4 text-fg-secondary">
            {children}
          </div>
          {error && !error.ok && (
            <Alert tone="danger" title={error.message} role="alert" />
          )}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" size="m" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={tone === "danger" ? "danger" : "primary"}
              size="m"
              disabled={pending}
            >
              {pending ? "Saving…" : submitLabel}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function ChangeItems({ options }: { options: { value: string; label: string }[] }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="type-body-s-strong mb-2 text-fg">
        What needs sending again?
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="checkbox"
              name="items"
              value={option.value}
              className="peer sr-only"
            />
            <span
              className={cn(
                chipClasses({ size: "compact" }),
                "peer-checked:border-ink peer-checked:bg-ink peer-checked:text-fg-inverse peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink [&_svg]:hidden peer-checked:[&_svg]:block",
              )}
            >
              <Check size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Comment({
  label,
  helper,
  placeholder,
}: {
  label: string;
  helper: string;
  placeholder: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="type-body-s-strong text-fg">
        {label}
      </label>
      <textarea
        id={id}
        name="note"
        required
        minLength={5}
        maxLength={2000}
        rows={3}
        placeholder={placeholder}
        aria-describedby={`${id}-helper`}
        className="focus-ring type-body-m w-full rounded-control border border-line-strong bg-surface px-3.5 py-3 text-fg placeholder:text-fg-tertiary"
      />
      <p id={`${id}-helper`} className="type-caption text-fg-secondary">
        {helper}
      </p>
    </div>
  );
}
