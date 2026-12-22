"use client";

import { cn } from "cn";
import { MapPin } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Checkbox } from "@/components/ds/checkbox";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import {
  GoogleAddressInput,
  type PickedLocation,
} from "@/components/google-address-input";
import { readDeliveryLocation } from "@/lib/delivery-location";
import { registerCustomer } from "./actions";

type RegistrationState = { error?: string };

const ADDRESS_ID = "register-address";

export function RegisterForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<
    RegistrationState,
    FormData
  >(registerCustomer, {});

  // Controlled so a rejected submission doesn't clear what was typed.
  const [values, setValues] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
    password: "",
    birthday: "",
  });
  const [marketing, setMarketing] = useState(false);
  const [address, setAddress] = useState("");
  // undefined until the saved delivery address has been read.
  const [savedLocation, setSavedLocation] = useState<
    PickedLocation | null | undefined
  >(undefined);

  useEffect(() => {
    const saved = readDeliveryLocation();
    setSavedLocation(saved);
    if (saved) setAddress(saved.address);
  }, []);

  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  const signInHref = next
    ? `/login?redirect=${encodeURIComponent(next)}`
    : "/login";

  return (
    <AuthShell
      title="Create account"
      intro={
        next.startsWith("/checkout")
          ? "Create an account to place your order. Your cart is saved."
          : "Create an account to order from Lagos kitchens and track your deliveries."
      }
    >
      {state.error && (
        <Alert tone="danger" title="Couldn't create your account" role="alert">
          {state.error}
        </Alert>
      )}

      <form action={formAction} className="flex flex-col gap-3.5">
        <input type="hidden" name="next" value={next} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="First name"
            autoComplete="given-name"
            required
            maxLength={60}
            {...field("first_name")}
          />
          <TextField
            label="Last name"
            autoComplete="family-name"
            required
            maxLength={60}
            {...field("last_name")}
          />
        </div>
        <TextField
          label="Phone number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          placeholder="0801 000 0000"
          helper="So the kitchen and rider can reach you on delivery day"
          {...field("phone")}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          helper="We'll send a 6-digit code to confirm it"
          {...field("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          helper="At least 8 characters"
          {...field("password")}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={ADDRESS_ID} className="type-body-s-strong text-fg">
            Delivery address
          </label>
          <div className={cn(fieldBoxClasses, "relative border-line-strong")}>
            <MapPin
              size={18}
              strokeWidth={2}
              absoluteStrokeWidth
              aria-hidden
              className="shrink-0 text-fg-secondary"
            />
            {savedLocation !== undefined && (
              <GoogleAddressInput
                id={ADDRESS_ID}
                name="primary_address"
                showMap={false}
                tone="light"
                rememberAsDeliveryLocation
                required
                initialLocation={savedLocation}
                value={address}
                onChange={setAddress}
                placeholder="Street, area or landmark"
                className="type-body-m h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
              />
            )}
          </div>
          <p className="type-body-s text-fg-secondary">
            Your usual address. You can add others later.
          </p>
        </div>

        <TextField
          label="Birthday (optional)"
          type="date"
          autoComplete="bday"
          helper="For birthday offers"
          {...field("birthday")}
        />

        <Checkbox
          name="marketing_opt_in"
          checked={marketing}
          onChange={(event) => setMarketing(event.target.checked)}
          label={
            <span className="type-body-m text-fg">
              Send me offers and promotions (optional)
            </span>
          }
        />

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="type-body-s text-center text-fg-secondary">
        Already have an account?{" "}
        <Link
          href={signInHref}
          className="focus-ring type-body-s-strong rounded-sm text-fg-action hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
