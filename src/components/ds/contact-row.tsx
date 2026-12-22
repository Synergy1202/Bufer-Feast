import { cn } from "cn";
import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

export function contactRowClasses(className?: string) {
  return cn(
    "focus-ring flex w-full items-center gap-3 rounded-control border border-line bg-surface p-3.5 text-left hover:border-line-strong",
    className,
  );
}

export function ContactRow({
  icon: Icon,
  title,
  meta,
  href,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  meta: string;
  href?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line text-action">
        <Icon size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-body-s-strong block text-fg">{title}</span>
        <span className="type-caption block whitespace-pre-line text-fg-tertiary">{meta}</span>
      </span>
      <ChevronRight size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden className="shrink-0 text-fg-tertiary" />
    </>
  );

  if (href) {
    const external = href.startsWith("http");
    return (
      <Link
        href={href}
        className={contactRowClasses()}
        target={external ? "_blank" : undefined}
        rel={external ? "noreferrer" : undefined}
      >
        {content}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={contactRowClasses()}>
      {content}
    </button>
  );
}
