import { NextResponse } from "next/server";
import { demoDb } from "@/lib/demo/db";
import { isDemoMode } from "@/lib/demo/mode";

export const dynamic = "force-dynamic";

/** Demo mode only: the role and status of a demo account, for the proxy (src/proxy.ts). */
export async function GET(request: Request) {
  if (!isDemoMode()) return new NextResponse(null, { status: 404 });
  const id = new URL(request.url).searchParams.get("id");
  const profile = demoDb()
    .read("profiles")
    .find((row) => row.id === id);
  const user = demoDb()
    .read("users")
    .find((row) => row.id === id);
  if (!user) return new NextResponse(null, { status: 404 });
  return NextResponse.json({
    role: profile?.role ?? "customer",
    status: profile?.status ?? null,
  });
}
