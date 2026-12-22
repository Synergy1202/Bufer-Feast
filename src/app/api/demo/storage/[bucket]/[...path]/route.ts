import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/demo/mode";
import { DEMO_PUBLIC_BUCKETS, readDemoFile } from "@/lib/demo/storage";

export const dynamic = "force-dynamic";

const SAFE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Demo mode only: serves pictures uploaded during the demo (dish photos,
 * kitchen logos), standing in for Supabase's public storage URLs.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ bucket: string; path: string[] }> },
) {
  if (!isDemoMode()) return new NextResponse(null, { status: 404 });
  const { bucket, path } = await params;
  if (!DEMO_PUBLIC_BUCKETS.has(bucket)) return new NextResponse(null, { status: 404 });

  const file = readDemoFile(bucket, path.join("/"));
  // Only pictures: never serve an upload as HTML or script from this site.
  if (!file || !SAFE_TYPES.has(file.type)) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
