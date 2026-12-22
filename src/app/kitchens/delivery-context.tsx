"use client";

import { cn } from "cn";
import {
  Briefcase,
  Calendar,
  House,
  type LucideIcon,
  MapPin,
  PartyPopper,
  Users,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ds/button";
import { Chip } from "@/components/ds/chip";
import { fieldBoxClasses } from "@/components/ds/text-field";
import {
  GoogleAddressInput,
  type PickedLocation,
} from "@/components/google-address-input";
import {
  type DeliveryPlan,
  lagosToday,
  MAX_GUESTS,
  OCCASIONS,
  type Occasion,
  shortDate,
} from "@/lib/delivery-plan";

const occasionIcons: Record<Occasion, LucideIcon> = {
  Home: House,
  Office: Briefcase,
  Event: PartyPopper,
};

const smallIcon = {
  size: 16,
  strokeWidth: 2,
  absoluteStrokeWidth: true,
} as const;
const fieldIcon = {
  size: 18,
  strokeWidth: 2,
  absoluteStrokeWidth: true,
} as const;

export function areaName(address: string) {
  return address.split(",")[0]?.trim() || address;
}

export function DeliveryContext({
  plan,
  address,
  addressInputId,
  editRequest,
  onLocationPicked,
  onPlanChange,
  submitLabel = "Update results",
}: {
  plan: DeliveryPlan;
  address: string | null;
  addressInputId: string;
  /** Bumped by the results when they want the customer to change details. */
  editRequest: number;
  onLocationPicked: (location: PickedLocation) => void;
  onPlanChange: (plan: DeliveryPlan) => void;
  submitLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [addressText, setAddressText] = useState(address ?? "");
  const [date, setDate] = useState(plan.date ?? "");
  const [guests, setGuests] = useState(String(plan.guests));
  const [occasion, setOccasion] = useState(plan.occasion);
  const [minDate, setMinDate] = useState<string>();

  useEffect(() => setMinDate(lagosToday()), []);
  useEffect(() => setAddressText(address ?? ""), [address]);
  const [focusRequest, setFocusRequest] = useState(0);

  useEffect(() => {
    if (editRequest === 0) return;
    setEditing(true);
    setFocusRequest(editRequest);
  }, [editRequest]);

  // Runs after the form is visible, so the address field can take focus.
  useEffect(() => {
    if (focusRequest === 0 || !editing) return;
    const input = document.getElementById(addressInputId);
    input?.scrollIntoView({ block: "center", behavior: "smooth" });
    input?.focus({ preventScroll: true });
    setFocusRequest(0);
  }, [focusRequest, editing, addressInputId]);

  const guestCount = Number(guests);
  const guestsValid =
    Number.isInteger(guestCount) && guestCount >= 1 && guestCount <= MAX_GUESTS;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!guestsValid) return;
    onPlanChange({ date: date || null, guests: guestCount, occasion });
    setEditing(false);
  }

  const OccasionIcon = plan.occasion ? occasionIcons[plan.occasion] : null;

  return (
    <div className="border-line border-b bg-surface">
      <div className="mx-auto max-w-[1200px] px-4 py-4 md:px-6">
        {!editing && (
          <div className="flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-2.5 md:hidden">
            <ul
              aria-label="Your delivery details"
              className="type-body-s-strong flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-fg"
            >
              <li className="flex min-w-0 items-center gap-1.5">
                <MapPin {...smallIcon} aria-hidden className="shrink-0" />
                <span className="truncate">
                  {address ? areaName(address) : "Add address"}
                </span>
              </li>
              <li className="flex items-center gap-1.5">
                <Calendar {...smallIcon} aria-hidden />
                {plan.date ? shortDate(plan.date) : "Any date"}
              </li>
              <li className="flex items-center gap-1.5">
                <Users {...smallIcon} aria-hidden />
                {plan.guests} {plan.guests === 1 ? "guest" : "guests"}
              </li>
              {plan.occasion && OccasionIcon && (
                <li className="flex items-center gap-1.5">
                  <OccasionIcon {...smallIcon} aria-hidden />
                  {plan.occasion}
                </li>
              )}
            </ul>
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label="Edit delivery details"
              className="focus-ring type-body-s-strong -mr-1 flex h-11 shrink-0 items-center rounded-control px-2 text-fg-action hover:underline"
            >
              Edit
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          aria-label="Delivery details"
          className={cn(
            "flex-col gap-3.5 md:flex md:flex-row md:flex-wrap md:items-end md:gap-3",
            editing ? "flex" : "hidden",
          )}
        >
          <div className="flex flex-col gap-1.5 md:w-[300px]">
            <label
              htmlFor={addressInputId}
              className="type-body-s-strong text-fg"
            >
              Deliver to
            </label>
            <div className={cn(fieldBoxClasses, "relative border-line-strong")}>
              <MapPin
                {...fieldIcon}
                aria-hidden
                className="text-fg-secondary"
              />
              <GoogleAddressInput
                id={addressInputId}
                showMap={false}
                tone="light"
                rememberAsDeliveryLocation
                value={addressText}
                onChange={setAddressText}
                onLocationChange={(picked) => {
                  if (picked) onLocationPicked(picked);
                }}
                placeholder="Street, area or landmark"
                className="type-body-m h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:w-[200px]">
            <label
              htmlFor="results-date"
              className="type-body-s-strong text-fg"
            >
              Date
            </label>
            <div className={cn(fieldBoxClasses, "border-line-strong")}>
              <Calendar
                {...fieldIcon}
                aria-hidden
                className="text-fg-secondary"
              />
              <input
                id="results-date"
                type="date"
                min={minDate}
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none [color-scheme:light]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:w-[120px]">
            <label
              htmlFor="results-guests"
              className="type-body-s-strong text-fg"
            >
              Guests
            </label>
            <div
              className={cn(
                fieldBoxClasses,
                guestsValid
                  ? "border-line-strong"
                  : "border-danger shadow-[inset_0_0_0_1px_var(--color-danger)]",
              )}
            >
              <Users {...fieldIcon} aria-hidden className="text-fg-secondary" />
              <input
                id="results-guests"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_GUESTS}
                required
                value={guests}
                aria-invalid={guestsValid ? undefined : true}
                aria-describedby={
                  guestsValid ? undefined : "results-guests-error"
                }
                onChange={(event) => setGuests(event.target.value)}
                className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none"
              />
            </div>
            {!guestsValid && (
              <p
                id="results-guests-error"
                className="type-body-s text-danger md:hidden"
              >
                Enter 1 to {MAX_GUESTS} guests.
              </p>
            )}
          </div>

          <fieldset className="flex min-w-0 flex-col gap-1.5">
            <legend className="type-body-s-strong mb-1.5 text-fg">
              Occasion
            </legend>
            <div className="flex flex-wrap gap-2">
              {OCCASIONS.map((option) => (
                <Chip
                  key={option}
                  selected={occasion === option}
                  onClick={() =>
                    setOccasion((current) =>
                      current === option ? null : option,
                    )
                  }
                >
                  {option}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className="flex gap-3 md:ml-auto">
            {editing && (
              <Button
                type="button"
                variant="secondary"
                className="flex-1 md:hidden"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            )}
            <Button type="submit" className="flex-1 md:flex-none">
              {submitLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
