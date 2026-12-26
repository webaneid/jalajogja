export const dynamic = "force-dynamic";
// Berkas asli surat untuk penerima tautan yang sudah membukanya.
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { isUnlocked, loadLetterLink } from "@/lib/letter-link.server";
import { scanList } from "@/lib/letter-scan";
import { scanResponse } from "@/lib/letter-scan.server";

export async function GET(req: NextRequest, { params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  const link = await loadLetterLink(slug, token);
  if (!link || !(await isUnlocked(link))) return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  const { db, schema } = link.tenant;
  const [letter] = await db.select({ scans: schema.letters.attachmentUrls }).from(schema.letters)
    .where(eq(schema.letters.id, link.row.letterId)).limit(1);
  return scanResponse(slug, scanList(letter?.scans, link.row.letterId)[Number(req.nextUrl.searchParams.get("i") ?? 0)]);
}
