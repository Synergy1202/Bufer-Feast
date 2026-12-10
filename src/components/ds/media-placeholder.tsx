import { cn } from "cn";
import { Package } from "lucide-react";

export function MediaPlaceholder({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Photo placeholder: ${label}`}
      className={cn(
        "flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-card bg-[linear-gradient(135deg,#fadbb8_0%,#ed9e61_71%)] p-3 text-brand-ink",
        className,
      )}
    >
      <Package size={20} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      <span className="type-caption text-center">PHOTO · {label}</span>
    </div>
  );
}
