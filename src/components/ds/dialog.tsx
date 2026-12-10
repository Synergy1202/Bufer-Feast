"use client";

import { cn } from "cn";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "./button";

export function Dialog({
  open,
  onClose,
  title,
  children,
  confirmLabel = "Continue",
  cancelLabel = "Cancel",
  onConfirm,
  tone = "default",
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
  tone?: "default" | "destructive";
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={onClose}
      className={cn(
        "m-auto w-[min(400px,calc(100vw-32px))] rounded-panel bg-surface p-6 text-fg shadow-overlay backdrop:bg-ink/40",
        className,
      )}
    >
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="type-heading-m text-fg">
          {title}
        </h2>
        {children && (
          <div className="type-body-m text-fg-secondary">{children}</div>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" size="m" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "destructive" ? "danger" : "primary"}
            size="m"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
