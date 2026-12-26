export const dynamic = "force-dynamic";
// GET /api/letters/[id]/pdf?slug= — PDF surat dari bucket privat, hanya untuk yang berhak membaca surat.

import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite, hasReadAccess } from "@/lib/permissions";
import { getPrivate } from "@/lib/minio";
import { letterPdfKey } from "@/lib/letter-content.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deny = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = request.nextUrl.searchParams.get("slug");
  if (!slug || !UUID.test(id)) return deny("Permintaan tidak valid.", 400);

  const access = await getTenantAccess(slug);
  if (!access) return deny("Unauthorized", 401);
  const readAll = hasReadAccess(access.tenantUser, "surat");
  if (!readAll && !canWrite(access.tenantUser, "surat")) return deny("Akses ditolak.", 403);

  const { db, schema } = createTenantDb(slug);
  const [letter] = await db
    .select({ createdBy: schema.letters.createdBy, number: schema.letters.letterNumber })
    .from(schema.letters).where(eq(schema.letters.id, id)).limit(1);
  if (!letter) return deny("Surat tidak ditemukan.", 404);
  if (!readAll && letter.createdBy !== access.tenantUser.id) return deny("Akses ditolak.", 403);

  const file = await getPrivate(slug, letterPdfKey(id)).catch(() => null);
  if (!file) return deny("PDF belum dibuat.", 404);

  const name = (letter.number ?? "surat").replace(/[^A-Za-z0-9-]+/g, "_");
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
