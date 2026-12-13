"use client";

import { cn } from "cn";
import { Check } from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Checkbox } from "@/components/ds/checkbox";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import { GoogleAddressInput } from "@/components/google-address-input";
import { type ApplyState, applyAsVendor } from "./apply-action";

const STEPS = ["Account", "Kitchen", "Documents", "Bank and terms"] as const;

const VENDOR_TYPES = [
  { value: "home_food", label: "Home kitchen" },
  { value: "restaurant", label: "Restaurant" },
  { value: "local_dish", label: "Local dishes" },
];

const ID_TYPES = [
  { value: "national_id", label: "National ID (NIN slip or card)" },
  { value: "drivers_license", label: "Driver's licence" },
  { value: "international_passport", label: "International passport" },
  { value: "voters_card", label: "Voter's card" },
];

const DOCUMENT_TYPES =
  ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

function SelectField({
  id,
  label,
  options,
  placeholder,
}: {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="type-body-s-strong text-fg">
        {label}
      </label>
      <select id={id} name={id} required defaultValue="" className={cn(fieldBoxClasses, "type-body-m px-3.5 text-fg")}>
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function FileField({ id, label, helper }: { id: string; label: string; helper: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="type-body-s-strong text-fg">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type="file"
        required
        accept={DOCUMENT_TYPES}
        className="type-body-s rounded-control border border-line-strong border-dashed bg-surface p-3 text-fg file:mr-3 file:rounded-control file:border-0 file:bg-quiet file:px-3 file:py-2 file:font-semibold file:text-fg"
      />
      <p className="type-body-s text-fg-secondary">{helper}</p>
    </div>
  );
}

export function ApplyForm() {
  const [state, action, pending] = useActionState<ApplyState, FormData>(
    applyAsVendor,
    { error: "" },
  );
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const steps = useRef<(HTMLFieldSetElement | null)[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.error) heading.current?.focus();
  }, [state]);

  /** Checks the current step's fields with the browser's own rules. */
  function stepIsValid(index: number) {
    const fields = steps.current[index]?.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("input:not([type=hidden]), select");
    for (const field of fields ?? []) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  }

  function go(index: number) {
    if (index > step && !stepIsValid(step)) return;
    setStep(index);
    setReached((value) => Math.max(value, index));
    requestAnimationFrame(() => heading.current?.focus());
  }

  const last = step === STEPS.length - 1;

  return (
    <form
      action={action}
      encType="multipart/form-data"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!last) {
          go(step + 1);
        } else if (stepIsValid(step)) {
          // Submit by hand so React doesn't clear the fields (and chosen
          // files) if the application is refused.
          const data = new FormData(event.currentTarget);
          startTransition(() => action(data));
        }
      }}
      className="flex flex-col gap-4"
    >
      <ol aria-label="Application steps" className="flex flex-wrap gap-2">
        {STEPS.map((label, index) => {
          const done = index < step;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => index <= reached && go(index)}
                disabled={index > reached}
                aria-current={index === step ? "step" : undefined}
                className={cn(
                  "focus-ring type-body-s-strong inline-flex h-9 items-center gap-1.5 rounded-full px-3.5",
                  index === step
                    ? "bg-ink text-fg-inverse"
                    : done
                      ? "bg-success-subtle text-success"
                      : "border border-line-strong bg-surface text-fg-secondary disabled:text-fg-tertiary",
                )}
              >
                {done ? (
                  <Check size={14} strokeWidth={2.5} absoluteStrokeWidth aria-hidden />
                ) : (
                  <span aria-hidden>{index + 1}</span>
                )}
                {label}
              </button>
            </li>
          );
        })}
      </ol>

      <h2 ref={heading} tabIndex={-1} className="type-heading-m text-fg outline-none">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </h2>

      {state.error && (
        <Alert tone="danger" title="Application not sent" role="alert">
          {state.error}
        </Alert>
      )}

      <fieldset ref={(node) => { steps.current[0] = node; }} hidden={step !== 0}>
        <legend className="sr-only">Account</legend>
        <Card className="grid gap-4 md:grid-cols-2 md:p-5">
          <TextField label="Full legal name" name="full_name" autoComplete="name" required minLength={2} maxLength={120} helper="As it appears on your ID" />
          <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" required placeholder="0801 234 5678" />
          <TextField label="Email" name="email" type="email" autoComplete="email" required helper="We'll send a link to confirm it" />
          <TextField label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} helper="At least 8 characters" />
        </Card>
        <p className="type-body-s mt-3 text-fg-secondary">
          Already applied?{" "}
          <Link href="/login" className="focus-ring rounded-sm font-semibold text-fg-action underline">
            Sign in
          </Link>
        </p>
      </fieldset>

      <fieldset ref={(node) => { steps.current[1] = node; }} hidden={step !== 1}>
        <legend className="sr-only">Kitchen</legend>
        <Card className="flex flex-col gap-4 md:p-5">
          <TextField label="Business name" name="business_name" required minLength={2} maxLength={120} helper="Customers see this name" />
          <fieldset className="flex flex-col gap-2">
            <legend className="type-body-s-strong mb-1.5 text-fg">Type of kitchen</legend>
            <div className="flex flex-wrap gap-2">
              {VENDOR_TYPES.map((type, index) => (
                <label key={type.value} className="cursor-pointer">
                  <input type="radio" name="vendor_type" value={type.value} required={index === 0} className="peer sr-only" />
                  <span className="peer-focus-visible:focus-ring type-body-s-strong inline-flex h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-fg hover:bg-quiet peer-checked:border-ink peer-checked:bg-ink peer-checked:text-fg-inverse">
                    {type.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="location" className="type-body-s-strong text-fg">
              Kitchen address
            </label>
            <GoogleAddressInput
              id="location"
              name="location"
              tone="light"
              required
              showMap
              placeholder="Search for your kitchen's address"
              className={cn(fieldBoxClasses, "type-body-m w-full px-3.5 text-fg")}
            />
            <p className="type-body-s text-fg-secondary">
              Used to work out delivery distance. Customers only see your area.
            </p>
          </div>
        </Card>
      </fieldset>

      <fieldset ref={(node) => { steps.current[2] = node; }} hidden={step !== 2}>
        <legend className="sr-only">Documents</legend>
        <div className="flex flex-col gap-4">
          <Card className="grid gap-4 md:grid-cols-2 md:p-5">
            <h3 className="type-heading-s text-fg md:col-span-2">Identity</h3>
            <SelectField id="id_proof_type" label="ID type" placeholder="Choose an ID" options={ID_TYPES} />
            <TextField label="ID number" name="id_proof_number" required maxLength={40} />
            <div className="md:col-span-2">
              <FileField id="id_document" label="Photo or scan of your ID" helper="PDF, JPG or PNG, up to 10 MB" />
            </div>
          </Card>
          <Card className="grid gap-4 md:grid-cols-2 md:p-5">
            <h3 className="type-heading-s text-fg md:col-span-2">Business registration</h3>
            <TextField label="CAC registration number" name="cac_number" required maxLength={40} placeholder="RC or BN number" />
            <div className="md:col-span-2">
              <FileField id="cac_document" label="CAC certificate" helper="PDF, JPG or PNG, up to 10 MB" />
            </div>
          </Card>
          <p className="type-body-s text-fg-secondary">
            Documents are stored privately and only our review team can see
            them.
          </p>
        </div>
      </fieldset>

      <fieldset ref={(node) => { steps.current[3] = node; }} hidden={step !== 3}>
        <legend className="sr-only">Bank and terms</legend>
        <div className="flex flex-col gap-4">
          <Card className="grid gap-4 md:grid-cols-2 md:p-5">
            <h3 className="type-heading-s text-fg md:col-span-2">Bank account for payouts</h3>
            <TextField label="Bank" name="bank_name" maxLength={80} />
            <TextField label="Account number" name="account_number" inputMode="numeric" pattern="\d{10}" maxLength={10} helper="10 digits" />
            <TextField label="Account name" name="account_name" maxLength={120} className="md:col-span-2" />
            <p className="type-body-s text-fg-secondary md:col-span-2">
              Optional now. You'll need it before your first payout.
            </p>
          </Card>
          <Card className="flex flex-col gap-3 md:p-5">
            <h3 className="type-heading-s text-fg">Terms</h3>
            <Checkbox
              name="commission_terms"
              value="accepted"
              required
              label="I understand that Bufer Feast charges a 10% commission on every completed order, and I agree to the applicable terms and conditions."
            />
            <p className="type-body-s text-fg-secondary">
              After you send this, confirm your email. Our team then reviews
              your details, usually within a few working days, and you can
              start adding dishes once you're approved.
            </p>
          </Card>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {step > 0 ? (
          <Button type="button" variant="secondary" onClick={() => go(step - 1)}>
            Back
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={pending}>
          {last ? (pending ? "Sending application…" : "Send application") : `Continue to ${STEPS[step + 1].toLowerCase()}`}
        </Button>
      </div>
    </form>
  );
}
