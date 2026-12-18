"use client";

import { useActionState } from "react";
import { type BankState, revealAccountNumber } from "../actions";

/** The masked account number, with a logged "Show" for sending a transfer. */
export function AccountNumber({ vendorId, masked }: { vendorId: string; masked: string }) {
  const [state, action, pending] = useActionState<BankState, FormData>(revealAccountNumber, null);

  if (state?.ok) {
    return <span className="type-body-s-strong select-all font-mono text-fg">{state.accountNumber}</span>;
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:justify-end">
      <input type="hidden" name="vendorId" value={vendorId} />
      <span className="type-body-s-strong font-mono text-fg">{masked}</span>
      <button
        type="submit"
        disabled={pending}
        className="focus-ring type-body-s-strong rounded-control text-fg-action hover:underline disabled:text-fg-tertiary"
      >
        {pending ? "Showing…" : "Show full number"}
      </button>
      {state && !state.ok && (
        <span role="alert" className="type-caption basis-full text-danger sm:text-right">
          {state.message}
        </span>
      )}
    </form>
  );
}
