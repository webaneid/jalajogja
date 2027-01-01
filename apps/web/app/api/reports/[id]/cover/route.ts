export const dynamic = "force-dynamic";
// Unggah sampul jadi: disimpan resolusi cetak (maks. 2480 px), tercatat di Media Library.
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";
import { ensureBucket, publicUrl, uploadFile } from "@/lib/minio";
import { isSigned } from "@/lib/report-sign.server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug") ?? "";
  const access = slug ? await getTenantAccess(slug) : null;
  if (!access || !hasReportModule(access.tenant.tenantType) || !canEdit(access.tenantUser, "laporan")) return fail("Akses ditolak.", 403);
  if (!isUuid(id)) return fail("Laporan tidak ditemukan.", 404);
  const { db, schema } = createTenantDb(slug);
  const [report] = await db.select({ year: schema.annualReports.year }).from(schema.annualReports).where(eq(schema.annualReports.id, id)).limit(1);
  if (!report) return fail("Laporan tidak ditemukan.", 404);
  if (await isSigned(slug, id)) return fail("Laporan sudah ditandatangani. Cabut tanda tangan dulu untuk mengubah.", 409);

  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return fail("Berkas tidak ada.", 400);
  if (file.size > 15 * 1024 * 1024) return fail("Ukuran berkas maksimal 15 MB.", 400);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return fail("Gunakan gambar JPG, PNG, atau WebP.", 400);

  let output: Buffer, width: number, height: number;
  try {
    const result = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate()
      .resize({ width: 2480, height: 3900, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer({ resolveWithObject: true });
    output = result.data; width = result.info.width; height = result.info.height;
  } catch {
    return fail("Gambar tidak bisa dibaca.", 400);
  }

  const filename = `${randomUUID()}.jpg`;
  const path = `general/sampul/${filename}`;
  await ensureBucket(slug);
  await uploadFile(slug, path, output, "image/jpeg");
  const [media] = await db.insert(schema.media).values({
    filename, originalName: `Sampul Laporan ${report.year}`, mimeType: "image/jpeg", size: output.length,
    path, module: "general", uploadedBy: access.tenantUser.id, processingStatus: "done",
  }).returning({ id: schema.media.id });

  return NextResponse.json({ id: media!.id, url: publicUrl(slug, path), width, height });
}
