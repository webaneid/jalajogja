export const dynamic = "force-dynamic";
// Berkas laporan lengkap (PDF/DOCX): disimpan di bucket PRIVAT, hanya bisa diunduh yang boleh melihat programnya.
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deletePrivate, ensurePrivateBucket, getPrivate, uploadPrivate } from "@/lib/minio";
import { checkRateLimit } from "@/lib/rate-limit";
import { isUuid } from "@/lib/activities";
import { MAX_ATTACHMENT_BYTES } from "@/lib/work-realization";
import { canReport, changeAttachments, getRealization } from "@/lib/work-realization.server";
import { checkUpload, fail, routeGate } from "@/lib/work-program-route.server";

const TYPES = {
  pdf:  { mime: "application/pdf", magic: "%PDF-" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: "PK\u0003\u0004" },
} as const;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const blocked = checkUpload(req, MAX_ATTACHMENT_BYTES);
  if (blocked) return blocked;
  const g = await routeGate(req);
  if (!g) return fail("Akses ditolak.", 403);
  const programId = (await params).id;
  const activityId = req.nextUrl.searchParams.get("activity") ?? "";
  const found = await getRealization(g.tc, g.scope, programId, activityId);
  if (!found || !canReport(g.scope, found.program)) return fail("Akses ditolak.", 403);
  if (!checkRateLimit(`proker-berkas:${g.access.tenantUser.id}`, 20, 60 * 60_000).allowed) return fail("Terlalu banyak unggahan. Coba lagi nanti.", 429);

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Berkas tidak ada.", 400);
  if (file.size > MAX_ATTACHMENT_BYTES) return fail("Ukuran berkas maksimal 9 MB.", 400);
  // Ekstensi nama dipakai saat diunduh, jadi harus salah satu dari dua ini
  const ext = /\.(pdf|docx)$/i.exec(file.name)?.[1]?.toLowerCase() as keyof typeof TYPES | undefined;
  if (!ext) return fail("Gunakan berkas PDF atau DOCX.", 400);
  const body = Buffer.from(await file.arrayBuffer());
  if (body.subarray(0, TYPES[ext].magic.length).toString("latin1") !== TYPES[ext].magic) return fail("Gunakan berkas PDF atau DOCX.", 400);

  const id = randomUUID();
  const key = `program-kerja/${found.program.id}/${id}.${ext}`;
  const name = `${file.name.slice(0, -ext.length - 1).replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(0, 110) || "laporan"}.${ext}`;
  await ensurePrivateBucket(g.slug);
  await uploadPrivate(g.slug, key, body, TYPES[ext].mime);
  const res = await changeAttachments(g.tc, g.scope, programId, activityId, { add: { id, key, name, size: body.length, mime: TYPES[ext].mime } });
  if (!res.success) {
    await deletePrivate(g.slug, key).catch(() => {});
    return fail(res.error, 400);
  }
  revalidatePath(`/app/${g.slug}/program-kerja`, "layout");
  return NextResponse.json({ id });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await routeGate(req);
  const notFound = () => new NextResponse("Tidak ditemukan", { status: 404 });
  if (!g) return notFound();
  const fileId = req.nextUrl.searchParams.get("f") ?? "";
  const found = await getRealization(g.tc, g.scope, (await params).id, req.nextUrl.searchParams.get("activity") ?? "");
  const file = isUuid(fileId) ? found?.activity.attachments.find((a) => a.id === fileId) : undefined;
  if (!file) return notFound();
  let body: Buffer;
  try { body = await getPrivate(g.slug, file.key); } catch { return notFound(); }
  return new NextResponse(new Uint8Array(body), {
    headers: {
      "Content-Type": file.mime,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
