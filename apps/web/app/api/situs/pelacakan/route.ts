import { NextResponse } from "next/server";
import { getPlatformTracking } from "@/lib/platform-tracking.server";

export const dynamic = "force-dynamic";

// ID pelacakan situs Jalakarta untuk halaman dokumentasi (statis). ID ini memang tampil di HTML halaman, bukan rahasia.
export async function GET() {
  const { gtm, ga4 } = await getPlatformTracking();
  return NextResponse.json({ gtm, ga4 }, { headers: { "Cache-Control": "public, max-age=300" } });
}
