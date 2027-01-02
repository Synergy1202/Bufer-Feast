"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/server/admin";
import { parseSchedule } from "@/lib/kitchen-schedule";
import { requireVendor } from "@/lib/server/auth";

export type AvailabilityState = { error: string; saved?: boolean };

/** Saves only the open switch and opening hours, nothing else on the profile. */
export async function saveAvailability(
  _previous: AvailabilityState,
  formData: FormData,
): Promise<AvailabilityState> {
  const vendor = await requireVendor();
  const isOpen = formData.get("is_open") === "on";
  const hours = String(formData.get("opening_hours") ?? "").trim();
  if (!parseSchedule(hours)) return { error: "Choose at least one day and valid opening and closing times." };
  if (hours.length > 120) {
    return { error: "Keep your opening hours under 120 characters." };
  }

  const { error } = await adminClient()
    .from("profiles")
    .update({ is_open: isOpen, opening_hours: hours || null })
    .eq("id", vendor.id);
  if (error) {
    console.error("Availability save failed", error);
    return { error: "We couldn't save your availability. Please try again." };
  }

  revalidatePath("/vendor", "layout");
  revalidatePath("/kitchens");
  revalidatePath(`/kitchens/${vendor.id}`);
  return { error: "", saved: true };
}
