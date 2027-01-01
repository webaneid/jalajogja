export const dynamic = "force-dynamic";
// GET /api/documents/[id]/file?slug={slug}&version={versionId}
// Stream file dokumen dari MinIO. Publik → hanya versi aktif yang bebas.
// Internal atau versi lama → wajib login + akses Dokumen.

import { hasReadAccess } from "@/lib/permissions";
import { NextRequest } from "next/server";
import { createTenantDb } from "@jalajogja/db";
import { eq, and } from "drizzle-orm";
import { isActiveTenant } from "@/lib/tenant-active";
import { isValidUuid } from "@/lib/is-uuid";
import { documentFileName, isDocumentMime } from "@/lib/document-file";
import { getTenantAccess } from "@/lib/tenant";
import { s3, tenantBucket, privateBucket } from "@/lib/minio";
import { GetObjectCommand } from "@aws-sdk/client-s3";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: docId } = await params;
  const slug      = req.nextUrl.searchParams.get("slug");
  const versionId = req.nextUrl.searchParams.get("version"); // opsional — override versi aktif

  if (!slug) {
    return Response.json({ error: "slug diperlukan" }, { status: 400 });
  }

  if (!isValidUuid(docId) || (versionId && !isValidUuid(versionId)) || !(await isActiveTenant(slug))) {
    return Response.json({ error: "Dokumen tidak ditemukan" }, { status: 404 });
  }

  const { db, schema } = createTenantDb(slug);

  // Fetch dokumen
  const [doc] = await db
    .select({
      id:               schema.documents.id,
      visibility:       schema.documents.visibility,
      currentVersionId: schema.documents.currentVersionId,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, docId))
    .limit(1);

  if (!doc) {
    return Response.json({ error: "Dokumen tidak ditemukan" }, { status: 404 });
  }

  // Selain "versi aktif dokumen publik" → wajib akses
  const isOpen = doc.visibility === "public" && (!versionId || versionId === doc.currentVersionId);
  if (!isOpen) {
    const access = await getTenantAccess(slug);
    if (!access) return Response.json({ error: "Login diperlukan" }, { status: 401 });
    if (!hasReadAccess(access.tenantUser, "dokumen")) return Response.json({ error: "Akses ditolak." }, { status: 403 });
  }

  // Tentukan versi yang akan diambil
  const targetVersionId = versionId ?? doc.currentVersionId;
  if (!targetVersionId) {
    return Response.json({ error: "Dokumen belum punya file" }, { status: 404 });
  }

  // Fetch versi
  const [version] = await db
    .select({
      fileId:     schema.documentVersions.fileId,
      privateKey: schema.documentVersions.privateKey,
      mimeType:   schema.documentVersions.mimeType,
      fileName: schema.documentVersions.fileName,
    })
    .from(schema.documentVersions)
    .where(and(eq(schema.documentVersions.id, targetVersionId), eq(schema.documentVersions.documentId, docId)))
    .limit(1);

  if (!version) return Response.json({ error: "File tidak ditemukan" }, { status: 404 });

  // Bucket privat; `fileId` hanya untuk file lama yang belum dipindahkan. Jenis selalu dari isian server.
  let source: { bucket: string; key: string; mime: string | null } | null = null;
  if (version.privateKey) {
    source = { bucket: privateBucket(slug), key: version.privateKey, mime: version.mimeType };
  } else if (version.fileId) {
    const [media] = await db
      .select({ path: schema.media.path, mimeType: schema.media.mimeType })
      .from(schema.media)
      .where(eq(schema.media.id, version.fileId))
      .limit(1);
    if (media) source = { bucket: tenantBucket(slug), key: media.path, mime: media.mimeType };
  }
  if (!source) return Response.json({ error: "File tidak ditemukan" }, { status: 404 });

  // Stream dari MinIO
  try {
    const command = new GetObjectCommand({
      Bucket: source.bucket,
      Key:    source.key,
    });

    const s3Res = await s3.send(command);
    if (!s3Res.Body) {
      return Response.json({ error: "File kosong" }, { status: 500 });
    }

    // Jenis dari media (diisi server), dibatasi daftar; hanya PDF yang dibuka di peramban
    const contentType = isDocumentMime(source.mime) ? source.mime! : "application/octet-stream";
    const disposition = contentType === "application/pdf" ? "inline" : "attachment";
    const fileName    = encodeURIComponent(documentFileName(version.fileName, contentType));

    return new Response(s3Res.Body as ReadableStream, {
      headers: {
        "Content-Type":        contentType,
        "Content-Disposition": `${disposition}; filename="${fileName}"; filename*=UTF-8''${fileName}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control":       isOpen
          ? "public, max-age=60"
          : "private, no-cache",
      },
    });
  } catch (e) {
    console.error("dokumen file proxy:", e);
    return Response.json({ error: "Gagal mengambil file" }, { status: 500 });
  }
}
