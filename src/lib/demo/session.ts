import "server-only";
import { cookies } from "next/headers";
import type { AccountUser } from "@/lib/types";
import { demoDb } from "./db";
import { DEMO_COOKIE } from "./mode";

/** The demo account picked on the sign-in page, if it still exists. */
export async function demoUserId() {
  const id = (await cookies()).get(DEMO_COOKIE)?.value ?? null;
  if (!id) return null;
  return demoDb().read("users").some((user) => user.id === id) ? id : null;
}

export async function demoAccountUser(): Promise<AccountUser | null> {
  const id = await demoUserId();
  const user = id ? demoDb().read("users").find((row) => row.id === id) : null;
  if (!user) return null;
  const metadata = (user.user_metadata ?? {}) as { full_name?: unknown };
  return {
    id: user.id as string,
    email: (user.email as string) ?? "",
    name: typeof metadata.full_name === "string" ? metadata.full_name.slice(0, 80) : "",
  };
}

export async function setDemoUser(id: string | null) {
  const jar = await cookies();
  if (id) {
    jar.set(DEMO_COOKIE, id, { path: "/", httpOnly: true, sameSite: "lax" });
  } else {
    jar.set(DEMO_COOKIE, "", { path: "/", httpOnly: true, sameSite: "lax", maxAge: 0 });
  }
}
