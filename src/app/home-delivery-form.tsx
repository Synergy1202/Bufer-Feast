"use client";

import { Calendar, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ds/button";
import { Chip } from "@/components/ds/chip";
import { QuantityStepper } from "@/components/ds/quantity-stepper";
import { fieldBoxClasses } from "@/components/ds/text-field";
import { GoogleAddressInput } from "@/components/google-address-input";
import { readDeliveryLocation } from "@/lib/delivery-location";
import {
  DEFAULT_GUESTS,
  deliveryPlanQuery,
  lagosToday,
  MAX_GUESTS,
  OCCASIONS,
  type Occasion,
  shortDate,
} from "@/lib/delivery-plan";

const iconProps = {
  size: 20,
  strokeWidth: 2,
  absoluteStrokeWidth: true,
} as const;

export function HomeDeliveryForm() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const [minDate, setMinDate] = useState<string>();
  const [guests, setGuests] = useState(DEFAULT_GUESTS);
  const [occasion, setOccasion] = useState<Occasion | null>(null);

  useEffect(() => {
    setMinDate(lagosToday());
    const saved = readDeliveryLocation();
    if (saved) setAddress(saved.address);
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(
      `/kitchens?${deliveryPlanQuery({ date: date || null, guests, occasion })}`,
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Delivery details"
      className="flex w-full flex-col gap-3.5 rounded-panel border border-line bg-surface p-4 md:p-6"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="home-address" className="type-body-s-strong text-fg">
          Delivery address or area
        </label>
        <div className={`${fieldBoxClasses} relative border-line-strong`}>
          <MapPin {...iconProps} aria-hidden className="text-fg-secondary" />
          <GoogleAddressInput
            id="home-address"
            showMap={false}
            tone="light"
            rememberAsDeliveryLocation
            value={address}
            onChange={setAddress}
            placeholder="Street, area or landmark"
            className="type-body-m h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
          />
        </div>
        <p className="type-body-s text-fg-secondary">
          We check the exact pin at checkout.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="home-date" className="type-body-s-strong text-fg">
          Delivery date
        </label>
        <div className={`${fieldBoxClasses} border-line-strong`}>
          <Calendar {...iconProps} aria-hidden className="text-fg-secondary" />
          <input
            id="home-date"
            type="date"
            min={minDate}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="type-body-m h-full min-w-0 flex-1 bg-transparent text-fg outline-none [color-scheme:light]"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="type-body-s-strong text-fg">Number of guests</span>
          <span className="type-body-s text-fg-secondary">
            Used to suggest quantities
          </span>
        </div>
        <QuantityStepper
          label="number of guests"
          value={guests}
          unit="guests"
          min={1}
          max={MAX_GUESTS}
          onChange={setGuests}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="type-body-s-strong mb-2 text-fg">Occasion</legend>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((option) => (
            <Chip
              key={option}
              selected={occasion === option}
              onClick={() =>
                setOccasion((current) => (current === option ? null : option))
              }
            >
              {option}
            </Chip>
          ))}
        </div>
      </fieldset>

      <Button type="submit" className="w-full">
        {date ? `Find vendors for ${shortDate(date)}` : "Find vendors"}
      </Button>
    </form>
  );
}
