import type { Metadata } from "next";
import { ApplyForm } from "./apply-form";

export const metadata: Metadata = { title: "Become a vendor" };

export default function VendorSignupPage() {
  return (
    <div className="flex-1 bg-canvas text-fg">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-4 py-6 md:py-10">
        <div className="flex flex-col gap-1">
          <h1 className="type-heading-l text-fg">
            Become a Bufer Feast vendor
          </h1>
          <p className="type-body-m text-fg-secondary">
            Apply in four short steps. Have your ID and CAC certificate ready.
          </p>
        </div>
        <ApplyForm />
      </div>
    </div>
  );
}
