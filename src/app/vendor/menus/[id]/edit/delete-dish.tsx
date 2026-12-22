"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { type CatalogueActionState, deleteMenu } from "../../actions";

export function DeleteDish({ menuId, title }: { menuId: string; title: string }) {
  const [state, action, pending] = useActionState<CatalogueActionState, FormData>(
    deleteMenu,
    { error: "" },
  );
  const [confirming, setConfirming] = useState(false);

  return (
    <section aria-label="Delete dish" className="flex flex-col items-start gap-3 border-line border-t pt-4 lg:max-w-[calc(100%-360px)]">
      {state.error && (
        <Alert tone="danger" title="Not deleted" role="alert">
          {state.error}
        </Alert>
      )}
      {confirming ? (
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="menu_id" value={menuId} />
          <p className="type-body-m text-fg">
            Delete “{title}” from your catalogue? This can't be undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" size="m" disabled={pending}>
              {pending ? "Deleting…" : "Yes, delete"}
            </Button>
            <Button type="button" variant="secondary" size="m" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="ghost" size="m" onClick={() => setConfirming(true)} className="text-danger">
          Delete dish
        </Button>
      )}
    </section>
  );
}
