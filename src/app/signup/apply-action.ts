"use server";

import { unstable_rethrow } from "next/navigation";
import { registerVendor } from "./actions";

export type ApplyState = { error: string };

// Messages from registerVendor that are written for the applicant. Anything
// else (database or storage errors) is logged and replaced with a plain one.
const SAFE = [
  "Missing required fields",
  "Please ",
  "Password must",
  "Full legal name must",
  "Business name must",
  "Kitchen location must",
  "Identity document must",
  "CAC document must",
  "You must accept",
  "An account with this email",
  "A vendor application already exists",
];

/** Form-friendly wrapper: shows registerVendor's problems in the form. */
export async function applyAsVendor(
  _previous: ApplyState,
  formData: FormData,
): Promise<ApplyState> {
  try {
    await registerVendor(formData);
    return { error: "" };
  } catch (error) {
    unstable_rethrow(error);
    const message = error instanceof Error ? error.message : "";
    if (SAFE.some((prefix) => message.startsWith(prefix))) {
      return { error: message };
    }
    console.error("Vendor application failed", error);
    return {
      error:
        "We couldn't send your application. Nothing was saved, so please try again.",
    };
  }
}
