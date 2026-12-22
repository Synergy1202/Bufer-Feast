import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ds/card";
import { authClient, requireVendor } from "@/lib/server/auth";
import { VendorPage } from "../vendor-page";
import { AvailabilityForm } from "./availability-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const vendor = await requireVendor();
  const { data: profile, error } = await (await authClient())
    .from("profiles")
    .select("is_open, opening_hours, delivery_radius_km")
    .eq("id", vendor.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load availability: ${error.message}`);

  return (
    <VendorPage title="Availability">
      <AvailabilityForm
        isOpen={profile?.is_open !== false}
        openingHours={profile?.opening_hours ?? null}
      />
      <Card className="flex flex-col gap-1 md:p-5">
        <h2 className="type-heading-s text-fg">Order sizes and delivery area</h2>
        <p className="type-body-m text-fg-secondary">
          Minimum and maximum servings and same-day cut-offs are set on each
          dish in your{" "}
          <Link href="/vendor/menus" className="focus-ring rounded-sm font-semibold text-fg-action underline">
            catalogue
          </Link>
          . You deliver up to {profile?.delivery_radius_km ?? 15} km from your
          kitchen; change that in{" "}
          <Link href="/vendor/settings" className="focus-ring rounded-sm font-semibold text-fg-action underline">
            settings
          </Link>
          .
        </p>
      </Card>
    </VendorPage>
  );
}
