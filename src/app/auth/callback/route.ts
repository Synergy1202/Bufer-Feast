import { NextResponse } from "next/server";
import { authClient } from "@/lib/server/auth";
import { adminClient } from "@/lib/server/admin";
import { NEXT_PATH_COOKIE, safeNextPath } from "@/lib/safe-redirect";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=invalid_confirmation_link", url.origin));

  const client = await authClient();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=confirmation_failed", url.origin));

  const user = data.user;
  const admin = adminClient();
  const { data: existing, error: lookupError } = await admin.from("profiles")
    .select("role,primary_address,status").eq("id", user.id).maybeSingle();
  if (lookupError) throw new Error(`Unable to load account profile: ${lookupError.message}`);
  const role = existing?.role || (user.user_metadata?.role === "vendor" ? "vendor" : "customer");
  if (!existing) {
    const { error: insertError } = await admin.from("profiles").upsert({
      id: user.id,
      email: user.email || null,
      full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
      phone: user.user_metadata?.phone || null,
      primary_address: user.user_metadata?.primary_address || null,
      role,
      status: "pending",
    }, { onConflict: "id" });
    if (insertError) throw new Error(`Unable to create account profile: ${insertError.message}`);
  }
  if (role === "customer" && user.email_confirmed_at && existing?.status === "pending") {
    const { error: statusError } = await admin.from("profiles").update({ status: "active" }).eq("id", user.id);
    if (statusError) throw new Error(`Could not update account verification status: ${statusError.message}`);
  }
  if (role === "customer" && !(existing?.primary_address || user.user_metadata?.primary_address)) {
    return withoutNextCookie(NextResponse.redirect(new URL("/account/address", url.origin)));
  }
  // Set by the sign-in page so customers return to where they were, such as checkout.
  const next = safeNextPath(readCookie(request, NEXT_PATH_COOKIE), "/");
  return withoutNextCookie(
    NextResponse.redirect(new URL(role === "vendor" ? "/vendor/pending" : next, url.origin)),
  );
}

function readCookie(request: Request, name: string) {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(value.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function withoutNextCookie(response: NextResponse) {
  response.cookies.set(NEXT_PATH_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
