import { cn } from "cn";
import { Check } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

export type ChipProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-pressed"
> & {
  selected?: boolean;
  size?: "touch" | "compact";
};

export function chipClasses({
  selected = false,
  size = "touch",
  className,
}: {
  selected?: boolean;
  size?: "touch" | "compact";
  className?: string;
} = {}) {
  return cn(
    "focus-ring inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors disabled:cursor-not-allowed",
    size === "touch"
      ? "h-11 px-4 text-[15px] leading-[22px]"
      : "h-8 px-3 text-[13px] leading-[18px]",
    selected
      ? "bg-ink text-fg-inverse"
      : "border border-line-strong bg-surface text-fg hover:bg-quiet disabled:border-line disabled:text-fg-tertiary disabled:hover:bg-surface",
    className,
  );
}

export function Chip({
  selected = false,
  size = "touch",
  className,
  children,
  type = "button",
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={chipClasses({ selected, size, className })}
      {...props}
    >
      {selected && (
        <Check size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      )}
      {children}
    </button>
  );
}
