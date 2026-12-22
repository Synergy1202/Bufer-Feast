"use client";

import { cn } from "cn";
import { Minus, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

export function Accordion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("divide-y divide-line", className)}>{children}</div>;
}

export function AccordionItem({
  title,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  badge?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const Icon = open ? Minus : Plus;

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="focus-ring flex w-full items-center justify-between gap-3 rounded-control py-4 text-left"
      >
        <span className="type-body-m-strong min-w-0 flex-1 text-fg">{title}</span>
        <span className="flex shrink-0 items-center gap-3">
          {badge}
          <Icon size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden className="text-fg-secondary" />
        </span>
      </button>
      {open && <div className="type-body-s pb-4 pr-8 text-fg-secondary">{children}</div>}
    </div>
  );
}
