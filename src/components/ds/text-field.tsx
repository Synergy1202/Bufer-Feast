"use client";

import { cn } from "cn";
import { TriangleAlert } from "lucide-react";
import { type InputHTMLAttributes, type ReactNode, useId } from "react";

export type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
  leading?: ReactNode;
};

export const fieldBoxClasses =
  "flex h-12 w-full items-center gap-2.5 rounded-control border bg-surface px-3.5 transition-colors focus-within:border-ink focus-within:shadow-[inset_0_0_0_1px_var(--color-ink)] has-[:disabled]:bg-sunken";

export function TextField({
  label,
  helper,
  error,
  leading,
  className,
  id,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const hasHelper = Boolean(error ?? helper);

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="type-body-s-strong text-fg">
        {label}
      </label>
      <div
        className={cn(
          fieldBoxClasses,
          error
            ? "border-danger shadow-[inset_0_0_0_1px_var(--color-danger)]"
            : "border-line-strong",
        )}
      >
        {leading && (
          <span className="flex shrink-0 text-fg-secondary" aria-hidden>
            {leading}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hasHelper ? helperId : undefined}
          className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-tertiary disabled:cursor-not-allowed disabled:text-fg-tertiary"
          {...props}
        />
      </div>
      {error ? (
        <p
          id={helperId}
          className="type-body-s flex items-start gap-1.5 text-danger"
        >
          <TriangleAlert
            size={16}
            strokeWidth={2}
            absoluteStrokeWidth
            aria-hidden
            className="mt-px"
          />
          <span>{error}</span>
        </p>
      ) : helper ? (
        <p id={helperId} className="type-body-s text-fg-secondary">
          {helper}
        </p>
      ) : null}
    </div>
  );
}
