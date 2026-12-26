import "server-only";
import { NextResponse } from "next/server";
import { getPrivate } from "@/lib/minio";
import type { LetterScan } from "@/lib/letter-scan";

export async function scanResponse(slug: string, scan: LetterScan | undefined): Promise<NextResponse> {
  const file = scan && await getPrivate(slug, scan.key).catch(() => null);
  if (!scan || !file) return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": scan.type === "application/pdf" ? "application/pdf" : "image/jpeg",
      "Content-Disposition": `inline; filename="${scan.name.replace(/[^A-Za-z0-9._-]+/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
