import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authRateLimit } from "@/lib/server/auth-rate";
import { guard, readJson, apiError } from "@/lib/server/http";
import { AuthProblem } from "@/lib/server/problems";
import { canonicalSupabaseUrl } from "@/lib/server/supabase-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "bufer-pending-recovery";
const STORAGE = "jie_bulk_order-customer-auth";
type Pending = { kind: "token" | "code"; value: string; flowId?: string };

function readPending(encoded: string | undefined): Pending | null {
  if (!encoded) return null;
  try {
    const p = JSON.parse(encoded) as Partial<Pending>;
    if ((p.kind === "token" || p.kind === "code") && typeof p.value === "string" &&
        /^[-A-Za-z0-9_]{20,256}$/.test(p.value) &&
        (!p.flowId || /^[-A-Za-z0-9_]{1,128}$/.test(p.flowId))) return p as Pending;
  } catch {}
  return null;
}

function result(body: object, status = 200) {
  return NextResponse.json(body, {
    status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET() {
  const jar = await cookies();
  return result({ pending: Boolean(readPending(jar.get(COOKIE)?.value)) });
}

export async function POST(request: Request) {
  try {
    guard(request);
    authRateLimit(request, "password-recovery");
    const { body } = await readJson(request);
    const password = typeof body === "object" && body !== null && "password" in body
      ? body.password : null;
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return result({ error: "Choose a password between 8 and 128 characters." }, 400);
    }
    const jar = await cookies();
    const pending = readPending(jar.get(COOKIE)?.value);
    if (!pending) return result({ error: "Request a fresh password reset link.", invalid: true }, 400);

    const url = canonicalSupabaseUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL);
    const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!key) return result({ error: "Password recovery is unavailable. Try again later." }, 503);

    // Only import PKCE verifier cookies, never an existing signed-in account.
    // The recovered session is held in this request and never becomes a browser login.
    const verifierCookies = new Map(
      jar.getAll().filter(c => c.name.startsWith(STORAGE) && c.name.includes("code-verifier"))
        .map(c => [c.name, c.value]),
    );
    const client = createServerClient(url, key, {
      cookieOptions: { name: STORAGE },
      cookies: {
        getAll: () => [...verifierCookies].map(([name, value]) => ({ name, value })),
        setAll: values => {
          for (const { name, value, options } of values) {
            if (!value || options.maxAge === 0) verifierCookies.delete(name);
            else verifierCookies.set(name, value);
          }
        },
      },
    });

    const recovery = pending.kind === "token"
      ? await client.auth.verifyOtp({ token_hash: pending.value, type: "recovery" })
      : await client.auth.exchangeCodeForSession(pending.value, pending.flowId ? { flowId: pending.flowId } : undefined);
    const redirectType = "redirectType" in recovery.data ? recovery.data.redirectType : null;
    const verified = !recovery.error && !!recovery.data.session &&
      (pending.kind === "token" || redirectType === "recovery");

    // A recovery credential is one-time. Never reuse it or authorize a reset
    // using a pre-existing login, even if a link is invalid.
    jar.set(COOKIE, "", { path: "/api/auth/recovery", httpOnly: true, sameSite: "lax", maxAge: 0 });
    if (!verified) {
      return result({
        invalid: true,
        error: "This link has expired, has already been used, or was opened in a different browser. Request a new link.",
      }, 400);
    }

    const { error } = await client.auth.updateUser({ password });
    if (error) {
      await client.auth.signOut({ scope: "local" }).catch(() => undefined);
      return result({ invalid: true, error: "The password was not accepted. Request a fresh link and choose a different password." }, 400);
    }
    // Revoke the recovered account's refresh sessions. No browser session is
    // granted by this flow; sign in normally using the new password.
    await client.auth.signOut({ scope: "global" }).catch(() => undefined);
    return result({ ok: true });
  } catch (error) {
    if (error instanceof AuthProblem) return apiError(error);
    return result({ error: "Password recovery could not be completed. Try again later." }, 500);
  }
}
