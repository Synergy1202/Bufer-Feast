"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { changeOrderStatus, type OrderActionState } from "../actions";

const NEXT_STEP: Record<string, { status: string; label: string; hint: string }> =
  {
    confirmed: {
      status: "preparing",
      label: "Start preparing",
      hint: "Tell the customer you've started cooking.",
    },
    preparing: {
      status: "ready",
      label: "Mark ready for dispatch",
      hint: "Packed and ready for the rider to collect.",
    },
    ready: {
      status: "out_for_delivery",
      label: "Mark out for delivery",
      hint: "The rider has collected the order.",
    },
    out_for_delivery: {
      status: "delivered",
      label: "Mark delivered",
      hint: "The order reached the customer. They can then review it.",
    },
  };

export function OrderActions({
  orderId,
  status,
  pickup = false,
}: {
  orderId: string;
  status: string;
  pickup?: boolean;
}) {
  const [state, action, pending] = useActionState<OrderActionState, FormData>(
    changeOrderStatus,
    { error: "" },
  );
  const [confirmingReject, setConfirmingReject] = useState(false);

  const error = state.error && (
    <Alert tone="danger" title="Couldn't update the order" role="alert">
      {state.error}
    </Alert>
  );

  if (status === "pending") {
    return (
      <Card className="flex flex-col gap-3 md:p-5">
        {error}
        {confirmingReject ? (
          <>
            <p className="type-body-m-strong text-fg">Reject this order?</p>
            <p className="type-body-s text-fg-secondary">
              The customer sees that it was cancelled and is told to contact
              Bufer Feast support about a refund. This can't be undone.
            </p>
            <form action={action} className="flex flex-col gap-2.5">
              <input type="hidden" name="order_id" value={orderId} />
              <input type="hidden" name="status" value="cancelled" />
              <Button type="submit" variant="danger" disabled={pending} className="w-full">
                {pending ? "Rejecting…" : "Yes, reject order"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirmingReject(false)}
                className="w-full"
              >
                Keep it
              </Button>
            </form>
          </>
        ) : (
          <>
            <form action={action}>
              <input type="hidden" name="order_id" value={orderId} />
              <input type="hidden" name="status" value="confirmed" />
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? "Accepting…" : "Accept order"}
              </Button>
            </form>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => setConfirmingReject(true)}
              className="w-full"
            >
              Reject order
            </Button>
            <p className="type-caption text-fg-secondary">
              The customer has already paid. Accept only if you can cook and
              {pickup ? "have this order ready for pickup" : "deliver this order"} on the date shown.
            </p>
          </>
        )}
      </Card>
    );
  }

  const next = pickup && status === "preparing" ? { status: "ready", label: "Ready for pickup", hint: "Let the customer know their order is ready to collect." } : pickup && status === "ready" ? { status: "delivered", label: "Mark collected", hint: "Confirm the customer has collected the order. They can then review it." } : NEXT_STEP[status];
  if (!next) return error || null;

  return (
    <Card className="flex flex-col gap-3 md:p-5">
      {error}
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="order_id" value={orderId} />
        <input type="hidden" name="status" value={next.status} />
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Saving…" : next.label}
        </Button>
        <p className="type-caption text-fg-secondary">{next.hint}</p>
      </form>
    </Card>
  );
}
