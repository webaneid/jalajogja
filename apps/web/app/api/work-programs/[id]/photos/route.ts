export const dynamic = "force-dynamic";
// Unggah foto pelaksanaan program. Anggota divisi belum tentu punya izin Media, jadi jalurnya khusus dan sempit.
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { ensureBucket, publicUrl, uploadFile } from "@/lib/minio";
import { checkRateLimit } from "@/lib/rate-limit";
import { getProgram } from "@/lib/work-program-data.server";
import { canReport, PHOTO_PREFIX } from "@/lib/work-realization.server";
import { checkUpload, fail, routeGate } from "@/lib/work-program-route.server";

const MAX = 9 * 1024 * 1024; // di bawah potongan badan 10 MB milik middleware

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const blocked = checkUpload(req, MAX);
  if (blocked) return blocked;
  const g = await routeGate(req);
  if (!g) return fail("Akses ditolak.", 403);
  const program = await getProgram(g.tc, g.scope, (await params).id);
  if (!program || !canReport(g.scope, program) || !program.everApproved) return fail("Akses ditolak.", 403);
  if (!checkRateLimit(`proker-foto:${g.access.tenantUser.id}`, 60, 60 * 60_000).allowed) return fail("Terlalu banyak unggahan. Coba lagi nanti.", 429);

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Berkas tidak ada.", 400);
  if (file.size > MAX) return fail("Ukuran foto maksimal 9 MB.", 400);
  let output: Buffer;
  try {
    // Format ditentukan dari isi; diproses ulang (EXIF dibuang)
    output = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return fail("Gambar tidak bisa dibaca.", 400);
  }

  const filename = `${randomUUID()}.webp`;
  const path = `${PHOTO_PREFIX}${filename}`;
  await ensureBucket(g.slug);
  await uploadFile(g.slug, path, output, "image/webp");
  const [media] = await g.tc.db.insert(g.tc.schema.media).values({
    filename, originalName: `Foto program: ${program.title}`.slice(0, 200), mimeType: "image/webp", size: output.length,
    path, module: "general", uploadedBy: g.access.tenantUser.id, processingStatus: "done",
  }).returning({ id: g.tc.schema.media.id });

  return NextResponse.json({ id: media!.id, url: publicUrl(g.slug, path) });
}
