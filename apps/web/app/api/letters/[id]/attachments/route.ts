export const dynamic = "force-dynamic";
// Dokumen/scan surat masuk & keluar: GET ?slug=&i= (unduh) · POST (unggah) · DELETE ?key= — bucket privat.
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, getPermission } from "@/lib/permissions";
import { actorName, canSeeLetter, logLetter } from "@/lib/letter-access.server";
import { deletePrivate, ensurePrivateBucket, uploadPrivate } from "@/lib/minio";
import { MAX_SCAN_BYTES, MAX_SCANS, scanList } from "@/lib/letter-scan";
import { scanResponse } from "@/lib/letter-scan.server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const deny = (error: string, status: number) => NextResponse.json({ error }, { status });
type Ctx = { params: Promise<{ id: string }> };

async function load(req: NextRequest, { params }: Ctx, write: boolean) {
  const { id } = await params;
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug || !UUID.test(id)) return null;
  const access = await getTenantAccess(slug);
  if (!access) return null;
  const tenant = createTenantDb(slug);
  if (!(await canSeeLetter(tenant, access, id))) return null;
  const [letter] = await tenant.db.select().from(tenant.schema.letters).where(eq(tenant.schema.letters.id, id)).limit(1);
  if (!letter || letter.type === "internal") return null; // nota dinas tidak termasuk
  // Menulis: izin Edit, atau "Sendiri" atas surat buatannya
  if (write && !canEdit(access.tenantUser, "surat")
    && !(getPermission(access.tenantUser, "surat") === "own" && letter.createdBy === access.tenantUser.id)) return null;
  return { id, slug, access, tenant, letter };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const x = await load(req, ctx, false);
  if (!x) return deny("Akses ditolak.", 403);
  return scanResponse(x.slug, scanList(x.letter.attachmentUrls, x.id)[Number(req.nextUrl.searchParams.get("i") ?? 0)]);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const x = await load(req, ctx, true);
  if (!x) return deny("Akses ditolak.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_SCAN_BYTES + 100_000) return deny("Maksimal 5 MB per berkas.", 413);
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return deny("Berkas tidak ada.", 400);
  if (file.size > MAX_SCAN_BYTES) return deny("Maksimal 5 MB per berkas.", 413);

  // Jenis ditentukan dari isi, bukan dari klaim browser
  let body: Buffer = Buffer.from(await file.arrayBuffer());
  let type = "application/pdf", ext = "pdf";
  if (body.subarray(0, 5).toString() !== "%PDF-") {
    try {
      const meta = await sharp(body).metadata();
      if (meta.format !== "jpeg" && meta.format !== "png") return deny("Hanya PDF, JPG, atau PNG.", 415);
      body = await sharp(body).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" }).jpeg({ quality: 80 }).toBuffer();
      type = "image/jpeg"; ext = "jpg";
    } catch {
      return deny("Hanya PDF, JPG, atau PNG.", 415);
    }
  }

  const key = `letters/scan/${x.id}/${randomUUID()}.${ext}`;
  await ensurePrivateBucket(x.slug);
  await uploadPrivate(x.slug, key, body, type);

  const name = (file.name || "berkas").replace(/\.[^.]*$/, "").slice(0, 80) + `.${ext}`;
  const { db, schema } = x.tenant;
  // Kunci baris: dua unggahan bersamaan tidak saling menimpa daftar
  const added = await db.transaction(async (tx) => {
    const [row] = await tx.select({ scans: schema.letters.attachmentUrls }).from(schema.letters)
      .where(eq(schema.letters.id, x.id)).for("update");
    const list = scanList(row?.scans, x.id);
    if (list.length >= MAX_SCANS) return false;
    await tx.update(schema.letters).set({ attachmentUrls: [...list, { key, name, size: body.length, type }], updatedAt: new Date() })
      .where(eq(schema.letters.id, x.id));
    return true;
  });
  if (!added) {
    await deletePrivate(x.slug, key);
    return deny(`Maksimal ${MAX_SCANS} berkas per surat.`, 400);
  }
  await logLetter(x.tenant, x.id, await actorName(x.access), "Berkas diunggah", name);
  revalidatePath(`/app/${x.slug}/letters/${x.letter.type === "incoming" ? "masuk" : "keluar"}/${x.id}`);
  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const x = await load(req, ctx, true);
  if (!x) return deny("Akses ditolak.", 403);
  const key = req.nextUrl.searchParams.get("key");
  const { db, schema } = x.tenant;
  const removed = await db.transaction(async (tx) => {
    const [row] = await tx.select({ scans: schema.letters.attachmentUrls }).from(schema.letters)
      .where(eq(schema.letters.id, x.id)).for("update");
    const list = scanList(row?.scans, x.id);
    const hit = list.find((s) => s.key === key);
    if (hit) await tx.update(schema.letters).set({ attachmentUrls: list.filter((s) => s !== hit), updatedAt: new Date() })
      .where(eq(schema.letters.id, x.id));
    return hit;
  });
  if (!removed) return deny("Berkas tidak ditemukan.", 404);
  await deletePrivate(x.slug, removed.key);
  await logLetter(x.tenant, x.id, await actorName(x.access), "Berkas dihapus", removed.name);
  revalidatePath(`/app/${x.slug}/letters/${x.letter.type === "incoming" ? "masuk" : "keluar"}/${x.id}`);
  return NextResponse.json({ success: true });
}
