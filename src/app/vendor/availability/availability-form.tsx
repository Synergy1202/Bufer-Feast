"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Chip } from "@/components/ds/chip";
import { TextField } from "@/components/ds/text-field";
import { type AvailabilityState, saveAvailability } from "./actions";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const PATTERN = /^((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:, (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun))*) · (\d{2}:\d{2})–(\d{2}:\d{2})$/;

/** Reads hours saved by this form; older free-text hours can't be split. */
function parseHours(text: string | null) {
  const match = text?.trim().match(PATTERN);
  if (!match) return null;
  return { days: match[1].split(", "), opens: match[2], closes: match[3] };
}

function formatHours(days: string[], opens: string, closes: string) {
  const ordered = DAYS.filter((day) => days.includes(day));
  if (!ordered.length || !opens || !closes) return "";
  return `${ordered.join(", ")} · ${opens}–${closes}`;
}

export function AvailabilityForm({
  isOpen,
  openingHours,
}: {
  isOpen: boolean;
  openingHours: string | null;
}) {
  const [state, action, pending] = useActionState<AvailabilityState, FormData>(
    saveAvailability,
    { error: "" },
  );
  const parsed = parseHours(openingHours);
  const [open, setOpen] = useState(isOpen);
  const [days, setDays] = useState<string[]>(
    parsed?.days ?? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  );
  const [opens, setOpens] = useState(parsed?.opens ?? "08:00");
  const [closes, setCloses] = useState(parsed?.closes ?? "18:00");
  const hours = formatHours(days, opens, closes);
  const closesTooEarly = Boolean(opens && closes && closes <= opens);

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
      <input type="hidden" name="opening_hours" value={closesTooEarly ? "" : hours} />

      <div className="flex flex-col gap-4 lg:col-span-2">
        {state.error && (
          <Alert tone="danger" title="Not saved" role="alert">
            {state.error}
          </Alert>
        )}
        {!state.error && state.saved && (
          <Alert tone="success" title="Availability saved" role="status">
            {open
              ? "Customers can order from your kitchen."
              : "Customers can see your kitchen but can't check out."}
          </Alert>
        )}
      </div>

      <Card className="flex flex-col gap-3 md:p-5">
        <h2 className="type-heading-s text-fg">New orders</h2>
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="is_open"
            checked={open}
            onChange={(event) => setOpen(event.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="peer-focus-visible:focus-ring relative mt-0.5 h-7 w-12 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-action after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-5"
          />
          <span className="flex flex-col gap-0.5">
            <span className="type-body-m-strong text-fg">
              {open ? "Taking orders" : "Closed to new orders"}
            </span>
            <span className="type-body-s text-fg-secondary">
              When this is off, customers can still see your kitchen and
              dishes but can't check out. Orders already paid for aren't
              affected.
            </span>
          </span>
        </label>
      </Card>

      <Card className="flex flex-col gap-4 md:p-5">
        <h2 className="type-heading-s text-fg">Opening hours</h2>
        <fieldset className="flex flex-col gap-2">
          <legend className="type-body-s-strong mb-1 text-fg">Days you cook</legend>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((day) => (
              <Chip
                key={day}
                size="compact"
                selected={days.includes(day)}
                onClick={() =>
                  setDays((list) =>
                    list.includes(day) ? list.filter((item) => item !== day) : [...list, day],
                  )
                }
              >
                {day}
              </Chip>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Opens" type="time" value={opens} onChange={(event) => setOpens(event.target.value)} />
          <TextField
            label="Closes"
            type="time"
            value={closes}
            onChange={(event) => setCloses(event.target.value)}
            error={closesTooEarly ? "Must be after opening time" : undefined}
          />
        </div>
        <p className="type-body-s text-fg-secondary">
          {hours && !closesTooEarly
            ? `Your kitchen page will show: ${hours}`
            : "Choose at least one day to show opening hours."}
          {openingHours && !parsed && (
            <> Currently shown: “{openingHours}”, which saving will replace.</>
          )}
        </p>
        <p className="type-caption text-fg-secondary">
          Customers can place immediate or future orders only when you are taking orders and your kitchen is within these hours. Requested order times must also fit your weekly schedule.
        </p>
      </Card>

      <div className="lg:col-span-2">
        <Button type="submit" disabled={pending || closesTooEarly || !hours}>
          {pending ? "Saving…" : "Save availability"}
        </Button>
      </div>
    </form>
  );
}
