"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/safe-redirect";
import { isApprovedVendorStatus } from "@/lib/vendor-status";
import { demoDb } from "./db";
import { isDemoMode } from "./mode";
import { setDemoUser } from "./session";
import { clearDemoFiles } from "./storage";

function homeFor(id: string) {
  const profile = demoDb()
    .read("profiles")
    .find((row) => row.id === id);
  if (profile?.role === "admin") return "/admin";
  if (profile?.role === "vendor") {
    return isApprovedVendorStatus(profile.status as string | null)
      ? "/vendor/dashboard"
      : "/vendor/pending";
  }
  return "/";
}

export async function signInAsDemo(formData: FormData) {
  if (!isDemoMode()) throw new Error("Demo mode is off.");
  const id = String(formData.get("account_id") ?? "");
  if (!demoDb().read("users").some((user) => user.id === id)) {
    redirect("/login");
  }
  await setDemoUser(id);
  revalidatePath("/", "layout");
  redirect(safeNextPath(formData.get("next"), homeFor(id)));
}

export async function signOutDemo() {
  if (!isDemoMode()) throw new Error("Demo mode is off.");
  await setDemoUser(null);
  revalidatePath("/", "layout");
  redirect("/login");
}

/** Puts every sample order, dish and account back as it started. */
export async function resetDemo() {
  if (!isDemoMode()) throw new Error("Demo mode is off.");
  demoDb().reset();
  clearDemoFiles();
  await setDemoUser(null);
  revalidatePath("/", "layout");
  redirect("/login?demo=reset");
}
