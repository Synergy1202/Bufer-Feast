import { cn } from "cn";

export function Wordmark({
  className,
  inverse = false,
}: {
  className?: string;
  /** White "Bufer" for dark backgrounds, such as the admin sidebar. */
  inverse?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label="Bufer Feast"
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-control bg-brand-ink font-display text-[17px] font-bold italic text-brand-orange",
          inverse && "ring-1 ring-white/15",
        )}
      >
        BF
      </span>
      <span
        aria-hidden
        className={cn(
          "whitespace-nowrap font-display text-[20px] font-bold italic",
          inverse ? "text-fg-inverse" : "text-brand-ink",
        )}
      >
        Bufer <span className="text-brand-orange">Feast</span>
      </span>
    </span>
  );
}
