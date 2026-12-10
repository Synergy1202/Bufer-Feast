import { cn } from "cn";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "l" | "m";

const base =
  "focus-ring inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-colors disabled:cursor-not-allowed [&_svg]:shrink-0";

const sizes: Record<ButtonSize, string> = {
  l: "h-12 px-6 text-[15px] leading-5",
  m: "h-10 px-4 text-[13px] leading-[18px]",
};

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-action text-fg-inverse hover:bg-action-hover disabled:bg-action-disabled disabled:text-fg-tertiary",
  secondary:
    "border border-line-strong bg-surface text-fg hover:bg-quiet disabled:border-line disabled:bg-surface disabled:text-fg-tertiary",
  ghost:
    "text-fg-action hover:bg-action-subtle disabled:bg-transparent disabled:text-fg-tertiary",
  danger:
    "bg-danger text-fg-inverse hover:brightness-90 disabled:bg-action-disabled disabled:text-fg-tertiary disabled:brightness-100",
};

export function buttonClasses({
  variant = "primary",
  size = "l",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(base, sizes[size], variants[variant], className);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = "primary",
  size = "l",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}
