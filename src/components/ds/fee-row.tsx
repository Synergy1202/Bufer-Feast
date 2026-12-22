import { cn } from "cn";
import type { ReactNode } from "react";

export function FeeRow({
  label,
  amount,
  type = "line",
  className,
}: {
  label: ReactNode;
  amount: ReactNode;
  type?: "line" | "muted" | "total";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4",
        type === "total" ? "py-2" : "py-1",
        className,
      )}
    >
      <dt
        className={cn(
          "min-w-0 flex-1",
          type === "line" && "type-body-m text-fg",
          type === "muted" && "type-body-s text-fg-secondary",
          type === "total" && "type-heading-s text-fg",
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          "shrink-0 whitespace-nowrap",
          type === "line" && "type-numeric-m text-fg",
          type === "muted" && "type-body-s text-fg-secondary",
          type === "total" && "type-numeric-l text-fg",
        )}
      >
        {amount}
      </dd>
    </div>
  );
}

export function FeeList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <dl className={cn("flex flex-col", className)}>{children}</dl>;
}
