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
  type ReactNode,
} from "react";
import { Alert } from "@/components/ds/alert";
import { Button } from "@/components/ds/button";
import { Card } from "@/components/ds/card";
import { Checkbox } from "@/components/ds/checkbox";
import { fieldBoxClasses, TextField } from "@/components/ds/text-field";
import { FileField } from "@/components/document-file-field";
import { GoogleAddressInput } from "@/components/google-address-input";
import { type ApplyState, applyAsVendor } from "./apply-action";

const STEPS = [
  "Account",
  "Kitchen",
  "Documents",
  "Bank details",
  "Terms & submit",
] as const;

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

type Payout = { bank: string; number: string; name: string };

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

/** One document card on the Documents step, laid out like the V02 frame. */
function DocumentCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <Card className="grid gap-4 md:grid-cols-2 md:p-5">
      <div className="flex flex-col gap-1 md:col-span-2">
        <h3 className="type-heading-s text-fg">{title}</h3>
        <p className="type-body-s-strong text-fg">{subtitle}</p>
      </div>
      {children}
    </Card>
  );
}

/** A label and value row, as in the commission card on the V03 frame. */
function TermRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
      <dt className="type-body-s text-fg-secondary">{label}</dt>
      <dd className="type-body-m-strong text-right text-fg">{value}</dd>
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
  const form = useRef<HTMLFormElement>(null);
  const [payout, setPayout] = useState<Payout>({ bank: "", number: "", name: "" });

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
    if (index === STEPS.length - 1 && form.current) {
      // The last step repeats the payout account back for a final check.
      const data = new FormData(form.current);
      const text = (name: string) => String(data.get(name) ?? "").trim();
      setPayout({
        bank: text("bank_name"),
        number: text("account_number"),
        name: text("account_name"),
      });
    }
    setStep(index);
    setReached((value) => Math.max(value, index));
    requestAnimationFrame(() => heading.current?.focus());
  }

  const last = step === STEPS.length - 1;

  return (
    <form
      ref={form}
      action={action}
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
          <TextField label="Public area (optional)" name="public_area" maxLength={80} placeholder="e.g. Lekki, Lagos" helper="Enter your neighbourhood only, not your street or house number." />
          <div className="flex flex-col gap-1.5"><label htmlFor="signup-bio" className="type-body-s-strong">About your kitchen (optional)</label><textarea id="signup-bio" name="bio" rows={3} maxLength={1000} placeholder="Tell customers about your specialty and the food you prepare." className="type-body-m rounded-control border border-line-strong bg-surface p-3 text-fg" /></div>
          <div className="flex flex-col gap-1.5"><label htmlFor="signup-logo" className="type-body-s-strong">Business logo (optional)</label><input id="signup-logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="type-body-s w-full rounded-control border border-line-strong bg-surface p-3" /><p className="type-body-s text-fg-secondary">JPG, PNG or WebP, up to 2 MB. Your logo and about section will appear on your kitchen page when approved.</p></div>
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
          <DocumentCard title="Valid ID (required)" subtitle="NIN, driver's licence, passport or voter's card">
            <SelectField id="id_proof_type" label="ID type" placeholder="Choose an ID" options={ID_TYPES} />
            <TextField label="ID number" name="id_proof_number" required maxLength={40} />
            <div className="md:col-span-2">
              <FileField id="id_document" label="Photo or scan of your ID" helper="Make sure every corner and all the text are clear." />
            </div>
          </DocumentCard>
          <DocumentCard title="CAC certificate (optional)" subtitle="Business name or company registration — you can add this later">
            <TextField label="CAC registration number" name="cac_number" maxLength={40} placeholder="RC or BN number" />
            <div className="md:col-span-2">
              <FileField id="cac_document" label="CAC certificate (optional)" required={false} helper="You can skip this upload and continue to bank details." />
            </div>
          </DocumentCard>
          <p className="type-body-s text-fg-secondary">
            Documents are stored privately and only our review team can see
            them.
          </p>
        </div>
      </fieldset>

      <fieldset ref={(node) => { steps.current[3] = node; }} hidden={step !== 3}>
        <legend className="sr-only">Bank details</legend>
        <Card className="grid gap-4 md:grid-cols-2 md:p-5">
          <h3 className="type-heading-s text-fg md:col-span-2">Payout account</h3>
          <TextField label="Bank" name="bank_name" maxLength={80} />
          <TextField label="Account number" name="account_number" inputMode="numeric" pattern="\d{10}" maxLength={10} helper="10 digits" />
          <TextField label="Account name" name="account_name" maxLength={120} className="md:col-span-2" helper="Use an account in your own name or your business's registered name." />
          <p className="type-body-s text-fg-secondary md:col-span-2">
            Optional now. You'll need it before your first payout.
          </p>
        </Card>
      </fieldset>

      <fieldset ref={(node) => { steps.current[4] = node; }} hidden={step !== 4}>
        <legend className="sr-only">Terms and submit</legend>
        <div className="grid gap-4 md:grid-cols-2 md:items-start">
          <Card className="flex flex-col gap-3 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="type-heading-s text-fg">Payout account</h3>
              <button type="button" onClick={() => go(3)} className="focus-ring type-body-s-strong rounded-sm text-fg-action underline">
                Change
              </button>
            </div>
            {payout.number || payout.bank ? (
              <dl className="flex flex-col gap-2">
                <TermRow label="Bank" value={payout.bank || "Not given"} />
                <TermRow
                  label="Account number"
                  value={payout.number ? `•••• •••• ${payout.number.slice(-2)}` : "Not given"}
                />
                <TermRow label="Account name" value={payout.name || "Not given"} />
              </dl>
            ) : (
              <p className="type-body-m text-fg-secondary">
                Not added yet. You can add it later, before your first payout.
              </p>
            )}
          </Card>
          <Card className="flex flex-col gap-4 md:p-5">
            <h3 className="type-heading-s text-fg">Platform commission</h3>
            <dl className="flex flex-col gap-2">
              <TermRow label="Commission" value="10% of every completed order" />
              <TermRow label="Set by" value="Bufer Feast" />
            </dl>
            <Checkbox
              name="commission_terms"
              value="accepted"
              required
              label="I accept the 10% platform commission and the applicable terms and conditions."
            />
          </Card>
        </div>
        <p className="type-body-s mt-4 text-fg-secondary">
          After you submit, confirm your email. Our team then reviews your
          details, usually within a few working days, and you can start adding
          dishes once you're approved.
        </p>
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
          {last ? (pending ? "Submitting…" : "Submit for review") : `Continue to ${STEPS[step + 1].toLowerCase()}`}
        </Button>
      </div>
    </form>
  );
}
