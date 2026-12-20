import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ds/button";
import { fieldBoxClasses } from "@/components/ds/text-field";
import { GoogleAddressInput } from "@/components/google-address-input";
import { saveCustomerAddress } from "./actions";

export const metadata: Metadata = {
  title: "Add delivery address",
};

export default function AddressCompletionPage() {
  return (
    <AuthShell
      title="Add a delivery address"
      intro="Your Google account doesn't include a delivery address. Add one so we know where to deliver your order."
    >
      <form action={saveCustomerAddress} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="primary-address" className="type-body-s-strong text-fg">
            Delivery address
          </label>
          <div className={`${fieldBoxClasses} relative border-line-strong`}>
            <GoogleAddressInput
              id="primary-address"
              name="primary_address"
              ariaLabel="Delivery address"
              tone="light"
              rememberAsDeliveryLocation
              required
              placeholder="Search for your address"
              className="type-body-m h-full w-full min-w-0 bg-transparent text-fg outline-none placeholder:text-fg-tertiary"
            />
          </div>
          <p className="type-body-s text-fg-secondary">
            You can change or add more addresses later from your account.
          </p>
        </div>
        <Button type="submit" className="w-full">
          Save address
        </Button>
      </form>
    </AuthShell>
  );
}
