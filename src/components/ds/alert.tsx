import { cn } from "cn";
import {
  Check,
  Flag,
  Info,
  type LucideIcon,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";

type AlertTone = "info" | "warning" | "danger" | "success" | "demo";

const tones: Record<AlertTone, [string, string, LucideIcon]> = {
  info: ["bg-info-subtle", "text-info", Info],
  warning: ["bg-warning-subtle", "text-warning", TriangleAlert],
  danger: ["bg-danger-subtle", "text-danger", TriangleAlert],
  success: ["bg-success-subtle", "text-success", Check],
  demo: ["bg-demo-subtle", "text-demo", Flag],
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
  role,
}: {
  tone?: AlertTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  const [background, iconColor, Icon] = tones[tone];
  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-3 rounded-card p-3.5",
        background,
        className,
      )}
    >
      <Icon
        size={20}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className={cn("mt-px", iconColor)}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="type-body-m-strong text-fg">{title}</p>
        {children && (
          <div className="type-body-s text-fg-secondary">{children}</div>
        )}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
