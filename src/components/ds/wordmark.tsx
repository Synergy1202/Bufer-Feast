import { cn } from "cn";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Bufer Feast"
      className={cn("inline-flex items-center gap-2.5", className)}
    >
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-control bg-brand-ink font-display text-[17px] font-bold italic text-brand-orange"
      >
        BF
      </span>
      <span
        aria-hidden
        className="whitespace-nowrap font-display text-[20px] font-bold italic text-brand-ink"
      >
        Bufer <span className="text-brand-orange">Feast</span>
      </span>
    </span>
  );
}
