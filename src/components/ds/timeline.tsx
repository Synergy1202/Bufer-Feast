import { cn } from "cn";
import { Check, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

export type TimelineState = "done" | "current" | "upcoming" | "issue";

export function Timeline({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <ol aria-label={label} className={cn("flex flex-col", className)}>
      {children}
    </ol>
  );
}

const stateLabels: Record<TimelineState, string> = {
  done: "Done",
  current: "In progress",
  upcoming: "Not started",
  issue: "Problem",
};

export function TimelineStep({
  state,
  title,
  detail,
  last = false,
}: {
  state: TimelineState;
  title: ReactNode;
  detail?: ReactNode;
  last?: boolean;
}) {
  return (
    <li
      className="flex gap-3"
      aria-current={state === "current" ? "step" : undefined}
    >
      <div className="flex flex-col items-center self-stretch">
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full",
            state === "done" && "bg-success text-fg-inverse",
            state === "current" && "border-2 border-action bg-action-subtle",
            state === "upcoming" && "border-2 border-line-strong bg-surface",
            state === "issue" && "bg-danger text-fg-inverse",
          )}
        >
          {state === "done" && (
            <Check size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          )}
          {state === "current" && (
            <span className="size-2.5 rounded-full bg-action" />
          )}
          {state === "issue" && (
            <TriangleAlert
              size={16}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
            />
          )}
        </span>
        {!last && (
          <span
            className={cn(
              "w-0.5 flex-1",
              state === "done" ? "bg-success" : "bg-line",
            )}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pb-5">
        <span className="sr-only">{stateLabels[state]}: </span>
        <p
          className={cn(
            state === "upcoming"
              ? "type-body-m text-fg-tertiary"
              : "type-body-m-strong text-fg",
          )}
        >
          {title}
        </p>
        {detail && (
          <p
            className={cn(
              "type-body-s",
              state === "issue" ? "text-danger" : "text-fg-secondary",
            )}
          >
            {detail}
          </p>
        )}
      </div>
    </li>
  );
}
