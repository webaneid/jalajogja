export const dynamic = "force-dynamic";
// POST /api/documents/upload?tenant={slug} — file Dokumen langsung ke bucket privat (bukan Media Library).
import { NextRequest, NextResponse } from "next/server";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { ensurePrivateBucket, uploadPrivate } from "@/lib/minio";
import { DOC_MIME, DOCX_MIME, documentFileName, isDocumentMime, matchesDocumentSignature } from "@/lib/document-file";
import { DOCUMENT_MAX_SIZE, newDocumentKey, signUpload } from "@/lib/document-storage.server";

export async function POST(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("tenant");
  if (!slug) return NextResponse.json({ error: "tenant required" }, { status: 400 });

  const access = await getTenantAccess(slug);
  if (!access) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canEdit(access.tenantUser, "dokumen")) return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "file required" }, { status: 400 });
    if (file.size > DOCUMENT_MAX_SIZE) return NextResponse.json({ error: "Ukuran file maksimal 20 MB" }, { status: 400 });

    // Sebagian perangkat mengirim .doc/.docx tanpa jenis — tebak dari akhiran, isinya tetap diperiksa
    const mime = file.type && file.type !== "application/octet-stream" ? file.type
      : /\.docx$/i.test(file.name) ? DOCX_MIME : /\.doc$/i.test(file.name) ? DOC_MIME : file.type;
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isDocumentMime(mime) || !matchesDocumentSignature(mime, buffer)) {
      return NextResponse.json({ error: "File harus PDF, DOC, atau DOCX yang utuh." }, { status: 400 });
    }

    const key = newDocumentKey(mime);
    const name = documentFileName(file.name.slice(0, 200), mime);
    await ensurePrivateBucket(slug);
    await uploadPrivate(slug, key, buffer, mime);

    return NextResponse.json({ token: signUpload(slug, access.userId, { key, name, size: file.size, mime }), name, size: file.size, mime });
  } catch (e) {
    console.error("documents/upload:", e);
    return NextResponse.json({ error: "Gagal mengunggah file." }, { status: 500 });
  }
}
