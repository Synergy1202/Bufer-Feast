import { cn } from "cn";
import { Check } from "lucide-react";
import type { InputHTMLAttributes, ReactNode } from "react";

export type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> & {
  label: ReactNode;
  invalid?: boolean;
};

export function Checkbox({
  label,
  invalid = false,
  className,
  ...props
}: CheckboxProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 py-2.5 has-[:disabled]:cursor-not-allowed",
        className,
      )}
    >
      <span className="relative flex size-6 shrink-0">
        <input
          type="checkbox"
          aria-invalid={invalid || undefined}
          className={cn(
            "peer size-6 cursor-[inherit] appearance-none rounded-[6px] border-2 bg-surface checked:border-action checked:bg-action focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-60",
            invalid ? "border-danger" : "border-line-strong",
          )}
          {...props}
        />
        <Check
          size={16}
          strokeWidth={2}
          absoluteStrokeWidth
          aria-hidden
          className="pointer-events-none absolute inset-1 hidden text-fg-inverse peer-checked:block"
        />
      </span>
      <span className="type-body-m min-w-0 flex-1 text-fg">{label}</span>
    </label>
  );
}
