export const dynamic = "force-dynamic";
// GET /api/ekosistem/terms — kamus istilah sinergi. Publik: hanya nama istilah dan jumlah agregat.

import { NextRequest, NextResponse } from "next/server";
import { listTerms } from "@/lib/ecosystem-terms.server";
import { rateLimitGuard } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const blocked = rateLimitGuard(request, "ecosystem-terms", 60, 60_000);
  if (blocked) return blocked;
  try {
    return NextResponse.json({ terms: await listTerms() });
  } catch (err) {
    console.error("[ekosistem/terms]", err);
    return NextResponse.json({ terms: [] }, { status: 500 });
  }
}
