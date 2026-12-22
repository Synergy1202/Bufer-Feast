"use client";

import { cn } from "cn";
import { Minus, Plus } from "lucide-react";

export function QuantityStepper({
  value,
  unit,
  min = 0,
  max,
  step = 1,
  onChange,
  label,
  className,
}: {
  value: number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  label: string;
  className?: string;
}) {
  const atMin = value <= min;
  const atMax = max !== undefined && value >= max;
  const buttonClass =
    "focus-ring flex size-11 items-center justify-center rounded-[10px] text-fg-action disabled:cursor-not-allowed disabled:text-line-strong";

  return (
    <fieldset
      className={cn(
        "inline-flex h-12 items-center rounded-card border border-line-strong bg-surface",
        className,
      )}
    >
      <legend className="sr-only">{label}</legend>
      <button
        type="button"
        className={buttonClass}
        disabled={atMin}
        onClick={() => onChange(Math.max(min, value - step))}
        aria-label={`Decrease ${label}`}
      >
        <Minus size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      </button>
      <output
        aria-live="polite"
        className="flex w-16 flex-col items-center px-1.5 whitespace-nowrap"
      >
        <span className="type-numeric-m text-fg">{value}</span>
        {unit && <span className="type-caption text-fg-secondary">{unit}</span>}
      </output>
      <button
        type="button"
        className={buttonClass}
        disabled={atMax}
        onClick={() =>
          onChange(
            max === undefined ? value + step : Math.min(max, value + step),
          )
        }
        aria-label={`Increase ${label}`}
      >
        <Plus size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      </button>
    </fieldset>
  );
}
