import { authClient, requireCustomer } from "@/lib/server/auth";
import { guard, readJson, reply } from "@/lib/server/http";
import { AuthProblem } from "@/lib/server/problems";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    guard(request);
    const customer = await requireCustomer();
    const { body } = await readJson(request);
    if (!body || typeof body !== "object") return reply({ error: "Enter your profile details." }, 400);
    const { field, value } = body as { field?: unknown; value?: unknown };
    if (typeof value !== "string" || (field !== "full_name" && field !== "phone")) {
      return reply({ error: "Choose a valid profile field." }, 400);
    }
    const clean = value.trim();
    if (field === "full_name" && (clean.length < 2 || clean.length > 80)) {
      return reply({ error: "Enter your name (2 to 80 characters)." }, 400);
    }
    if (field === "phone" && (!/^\+?[\d ()-]+$/.test(clean) || clean.replace(/\D/g, "").length < 7 || clean.replace(/\D/g, "").length > 15)) {
      return reply({ error: "Enter a valid phone number, including the country code if needed." }, 400);
    }
    const client = await authClient();
    const { data, error } = await client
      .from("profiles")
      .update({ [field]: clean })
      .eq("id", customer.id)
      .eq("role", "customer")
      .select("full_name, phone")
      .maybeSingle();
    if (error || !data) {
      console.error("Profile update not confirmed", { code: error?.code ?? "NO_PROFILE" });
      return reply({ error: "We couldn't confirm the save. Refresh your account and try again if needed." }, 503);
    }
    return reply({ ok: true, value: field === "full_name" ? data.full_name : data.phone });
  } catch (error) {
    if (error instanceof AuthProblem) return reply({ error: error.message }, error.status);
    console.error("Profile update request failed");
    return reply({ error: "We couldn't confirm the save. Refresh your account before trying again." }, 503);
  }
}
