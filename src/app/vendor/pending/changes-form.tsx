"use client";

import { Check } from "lucide-react";
import { useActionState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { StatusBadge } from "@/components/ds/status-badge";
import { FileField } from "@/components/document-file-field";
import { CHANGE_ITEMS, type ChangeItem } from "@/lib/vendor-changes";
import { type ResubmitState, resubmitDocuments } from "./actions";

/** The "Application needs changes" form (V05): new files, then resubmit. */
export function ChangesForm({
  items,
  unchanged,
}: {
  items: ChangeItem[];
  /** Parts of the application the admin didn't ask about. */
  unchanged: string[];
}) {
  const [state, action, pending] = useActionState<ResubmitState, FormData>(
    resubmitDocuments,
    { error: "" },
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error && (
        <Alert tone="danger" title="Not resubmitted" role="alert">
          {state.error}
        </Alert>
      )}

      {items.map((item) => {
        const { label, current } = CHANGE_ITEMS[item];
        return (
          <Card key={item} className="flex flex-col gap-3 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="type-heading-s text-fg">{label}</h2>
              <StatusBadge status="Changes requested" />
            </div>
            <FileField
              id={item}
              label="Upload a new file"
              flagged={{ title: current, detail: "Our team asked for a new copy. Choose a clearer file." }}
            />
          </Card>
        );
      })}

      {unchanged.length > 0 && (
        <Card className="flex flex-col gap-2 md:p-5">
          <h2 className="type-body-m-strong text-fg">No changes needed</h2>
          <p className="type-body-s-strong flex items-start gap-2 text-success">
            <Check size={16} strokeWidth={2.5} absoluteStrokeWidth aria-hidden className="mt-0.5 shrink-0" />
            {unchanged.join(", ")}
          </p>
        </Card>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Resubmitting…" : "Resubmit for review"}
        </Button>
      </div>
    </form>
  );
}
