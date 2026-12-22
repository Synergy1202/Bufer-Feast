import { cn } from "cn";
import {
  Calendar,
  Check,
  Clock,
  File,
  Flag,
  Info,
  Lock,
  Minus,
  type LucideIcon,
  Package,
  Receipt,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
  Truck,
  Wallet,
  X,
} from "lucide-react";

type Tone = "warning" | "info" | "success" | "danger" | "neutral" | "demo";

const tones: Record<Tone, string> = {
  warning: "bg-warning-subtle text-warning",
  info: "bg-info-subtle text-info",
  success: "bg-success-subtle text-success",
  danger: "bg-danger-subtle text-danger",
  neutral: "bg-neutral-subtle text-neutral",
  demo: "bg-demo-subtle text-demo",
};

const statuses = {
  "Awaiting vendor": ["warning", Clock],
  Confirmed: ["info", Check],
  Preparing: ["info", Package],
  "Ready for dispatch": ["info", Package],
  "Out for delivery": ["info", Truck],
  Delivered: ["success", Check],
  Rejected: ["danger", X],
  Expired: ["danger", Clock],
  "Payment failed": ["danger", TriangleAlert],
  "Refund pending": ["warning", RotateCw],
  Refunded: ["neutral", Receipt],
  Disputed: ["danger", Flag],
  Verified: ["success", ShieldCheck],
  "Pending review": ["warning", Clock],
  "Changes requested": ["warning", TriangleAlert],
  Suspended: ["danger", Lock],
  Draft: ["neutral", File],
  "Not added": ["neutral", Minus],
  Published: ["success", Check],
  "Out of stock": ["neutral", X],
  "Low capacity": ["warning", TriangleAlert],
  "Sold out": ["neutral", X],
  "Paid out": ["success", Wallet],
  Scheduled: ["info", Calendar],
  "Demo data": ["demo", Info],
  Provisional: ["demo", Flag],
  "Decision needed": ["danger", Flag],
  "Needs legal review": ["warning", TriangleAlert],
} satisfies Record<string, [Tone, LucideIcon]>;

export type BadgeStatus = keyof typeof statuses;

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: BadgeStatus;
  label?: string;
  className?: string;
}) {
  const [tone, Icon] = statuses[status];
  return (
    <span
      className={cn(
        "type-label-s inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full pr-2.5 pl-2",
        tones[tone],
        className,
      )}
    >
      <Icon size={14} strokeWidth={2} absoluteStrokeWidth aria-hidden />
      {label ?? status}
    </span>
  );
}
