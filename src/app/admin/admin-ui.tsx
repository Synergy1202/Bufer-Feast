import { cn } from "cn";
import { Check, ChevronLeft, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { chipClasses } from "@/components/ds/chip";

/** Title bar and content area for an admin page. */
export function AdminPage({
  title,
  meta,
  back,
  children,
}: {
  title: ReactNode;
  /** Shown at the right of the title bar: tabs, a status, actions. */
  meta?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-line border-b bg-surface">
        <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:min-h-[72px] md:px-8">
          <div className="flex min-w-0 flex-[1_1_auto] flex-col">
            {back && (
              <Link
                href={back.href}
                className="focus-ring type-body-s-strong -ml-1 inline-flex items-center gap-0.5 self-start rounded-control text-fg-secondary hover:text-fg"
              >
                <ChevronLeft
                  size={18}
                  strokeWidth={2}
                  absoluteStrokeWidth
                  aria-hidden
                />
                {back.label}
              </Link>
            )}
            <h1 className="type-heading-l text-fg">{title}</h1>
          </div>
          {meta && (
            <div className="flex flex-wrap items-center gap-2">{meta}</div>
          )}
        </div>
      </header>
      <div className="flex flex-col gap-4 px-4 py-4 md:gap-5 md:px-8 md:py-6">
        {children}
      </div>
    </>
  );
}

/** Links styled as chips, for switching between views of one page. */
export function TabLinks({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; label: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={chipClasses({ selected: tab.current, size: "compact" })}
        >
          {tab.current && (
            <Check size={16} strokeWidth={2} absoluteStrokeWidth aria-hidden />
          )}
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** Search box for a GET filter form. */
export function SearchField({
  name = "q",
  label,
  placeholder,
  defaultValue,
}: {
  name?: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
}) {
  return (
    <label className="relative flex min-w-0 flex-[1_1_260px] md:max-w-[320px]">
      <span className="sr-only">{label}</span>
      <Search
        size={18}
        strokeWidth={2}
        absoluteStrokeWidth
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-tertiary"
      />
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="focus-ring type-body-s h-10 w-full rounded-control border border-line-strong bg-surface pr-3 pl-10 text-fg placeholder:text-fg-tertiary"
      />
    </label>
  );
}

/** A select for a GET filter form, styled like a chip. */
export function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex items-center">
      <span className="sr-only">{label}</span>
      <select
        name={name}
        defaultValue={value}
        className={cn(
          "focus-ring type-body-s-strong h-8 rounded-full border bg-surface pr-8 pl-3 text-fg",
          value ? "border-ink" : "border-line-strong",
        )}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {label}: {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Table({
  label,
  head,
  children,
  empty,
}: {
  label: string;
  head: ReactNode[];
  children: ReactNode;
  /** Shown instead of the table when there are no rows. */
  empty?: ReactNode;
}) {
  if (empty) {
    return (
      <div className="rounded-card border border-line bg-surface px-6 py-12 text-center">
        {empty}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-surface">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="bg-sunken">
            {head.map((cell, index) => (
              <th
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed headings
                key={index}
                scope="col"
                className="type-label-s px-3 py-3 font-semibold text-fg-secondary first:pl-4"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td:first-child]:pl-4 [&_td]:px-3 [&_td]:py-3.5 [&_tr]:border-line [&_tr]:border-t">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <>
      <p className="type-heading-s text-fg">{title}</p>
      {children && (
        <p className="type-body-s mt-1 text-fg-secondary">{children}</p>
      )}
    </>
  );
}

export function StatCard({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-card border border-line bg-surface p-5">
      <span className="type-body-s text-fg-secondary">{label}</span>
      <span className="type-numeric-l text-fg">{value}</span>
      {note && <span className="type-caption text-fg-secondary">{note}</span>}
    </div>
  );
}

const barTones = {
  ink: "bg-ink",
  action: "bg-action",
  warning: "bg-warning",
  info: "bg-info",
  success: "bg-success",
  danger: "bg-danger",
} as const;

/** Labelled horizontal bars, scaled to the largest value. */
export function BarList({
  rows,
  format = (value) => String(value),
}: {
  rows: { label: string; value: number; tone?: keyof typeof barTones }[];
  format?: (value: number) => string;
}) {
  const largest = Math.max(1, ...rows.map((row) => row.value));
  // Narrow cards put each bar under its label; wider ones put it in between.
  return (
    <dl className="@container flex flex-col gap-3">
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 @xs:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto]"
        >
          <dt className="type-body-s text-fg @xs:truncate">{row.label}</dt>
          <span
            aria-hidden
            className="col-span-2 row-start-2 h-2 rounded-full bg-sunken @xs:col-span-1 @xs:col-start-2 @xs:row-start-1"
          >
            <span
              className={cn(
                "block h-2 rounded-full",
                barTones[row.tone ?? "ink"],
              )}
              style={{
                width: `${row.value > 0 ? Math.max(3, (row.value / largest) * 100) : 0}%`,
              }}
            />
          </span>
          <dd className="type-body-s-strong text-right text-fg @xs:min-w-12">
            {format(row.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "•••• 4417": the last four characters of a sensitive number. */
export function masked(value: string | null | undefined) {
  const clean = (value ?? "").replace(/\s+/g, "");
  if (!clean) return null;
  return `•••• ${clean.slice(-4)}`;
}

/** "Mon 14 Dec, 09:12" in Lagos time. */
export function shortDateTime(value: string | null | undefined) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}

/** "Mon 14 Dec" in Lagos time. */
export function shortDay(value: string | null | undefined) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}
