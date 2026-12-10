import { cn } from "cn";
import { Check } from "lucide-react";
import type { InputHTMLAttributes } from "react";

export type SlotOptionProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  time: string;
  meta: string;
  availability?: "available" | "limited" | "full";
};

export function SlotOption({
  time,
  meta,
  availability = "available",
  className,
  ...props
}: SlotOptionProps) {
  const full = availability === "full";
  return (
    <label
      className={cn(
        "group relative flex min-w-[168px] cursor-pointer flex-col gap-0.5 rounded-card border px-3.5 py-2.5 transition-colors has-[:checked]:border-action has-[:checked]:bg-action-subtle has-[:checked]:shadow-[inset_0_0_0_1px_var(--color-action)] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink",
        full
          ? "cursor-not-allowed border-line bg-sunken"
          : "border-line-strong bg-surface",
        className,
      )}
    >
      <input type="radio" disabled={full} className="sr-only" {...props} />
      <span
        className={cn(
          "type-label-m flex items-center gap-1.5",
          full ? "text-fg-tertiary" : "text-fg",
        )}
      >
        <Check
          size={16}
          strokeWidth={2}
          absoluteStrokeWidth
          aria-hidden
          className="hidden text-fg-action group-has-[:checked]:block"
        />
        {time}
      </span>
      <span
        className={cn(
          "type-body-s",
          full
            ? "text-fg-tertiary"
            : availability === "limited"
              ? "text-warning group-has-[:checked]:text-fg-secondary"
              : "text-fg-secondary",
        )}
      >
        {meta}
      </span>
    </label>
  );
}
