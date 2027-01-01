export const dynamic = "force-dynamic";
import { canWriteAny } from "@/lib/permissions";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";
import { createTenantDb } from "@jalajogja/db";
import { uploadFile, deleteFile, ensureBucket, buildPath, publicUrl } from "@/lib/minio";
import { shouldBypass, processImage, getVariantsForModule, type VariantKey } from "@/lib/image-processor";
import { randomUUID } from "crypto";
import { DOC_MIME, DOCX_MIME, isDocumentMime, matchesDocumentSignature } from "@/lib/document-file";
import path from "path";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg":       "jpg",
  "image/png":        "png",
  "image/gif":        "gif",
  "image/webp":       "webp",
  "image/svg+xml":    "svg",
  "application/pdf":  "pdf",
  [DOC_MIME]:         "doc",
  [DOCX_MIME]:        "docx",
  "video/mp4":        "mp4",
};

const MAX_SIZE = 20 * 1024 * 1024; // 20 MB

const VARIANT_SUFFIXES: Record<VariantKey, string> = {
  original:       "_ori",
  large:          "_lg",
  medium:         "_md",
  thumbnail:      "_th",
  square:         "_sq",
  "square-large": "_sql",
  profile:        "_pf",
};

// Urutan prioritas untuk path backward-compat (kode lama pakai path tunggal) — variant SEASPEK
// (large/medium/thumbnail, semua 1.91:1) didahulukan dari variant KOTAK (square-large/square,
// 1:1) sebelum profile/original. Kalau sumber terlalu kecil untuk "large" (umum untuk gambar
// dari the_content()/gallery WordPress import, biasanya ~700-800px), fallback jatuh ke
// medium/thumbnail (rasio sama, tetap wide) dulu — BUKAN langsung loncat ke square yang akan
// memotong paksa gambar landscape jadi kotak. Bug ditemukan dari laporan user: gambar konten
// WordPress import "selalu square" — root cause: urutan lama loncat large→square langsung.
const PATH_PRIORITY: VariantKey[] = ["large", "medium", "thumbnail", "square-large", "square", "profile", "original"];

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const slug   = req.nextUrl.searchParams.get("tenant");
  const module = req.nextUrl.searchParams.get("module") ?? "general";

  if (!slug) {
    return NextResponse.json({ error: "tenant required" }, { status: 400 });
  }

  // Dipakai sebagai awalan kunci penyimpanan; daftarnya sama dengan CHECK di tabel media
  if (!["website", "members", "letters", "shop", "general", "akun"].includes(module)) {
    return NextResponse.json({ error: "module tidak valid" }, { status: 400 });
  }

  const access = await getTenantAccess(slug);
  if (!access) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(canWriteAny(access.tenantUser))) return Response.json({ error: "Akses ditolak." }, { status: 403 });

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "Ukuran file maksimal 20 MB" }, { status: 400 });
  }

  // Sebagian perangkat mengirim .doc/.docx tanpa jenis — tebak dari akhiran, isinya tetap diperiksa di bawah
  const mime = file.type && file.type !== "application/octet-stream" ? file.type
    : /\.docx$/i.test(file.name) ? DOCX_MIME : /\.doc$/i.test(file.name) ? DOC_MIME : file.type;

  const ext = ALLOWED_TYPES[mime];
  if (!ext) {
    return NextResponse.json({ error: "Tipe file tidak didukung" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (isDocumentMime(mime) && !matchesDocumentSignature(mime, buffer)) {
    return NextResponse.json({ error: "Isi file tidak sesuai dengan jenisnya" }, { status: 400 });
  }
  const uuid   = randomUUID();
  await ensureBucket(slug);

  const { db: tenantDb, schema } = createTenantDb(slug);

  // ── Bypass: SVG dan non-gambar ─────────────────────────────────────────────
  if (shouldBypass(mime) || !mime.startsWith("image/")) {
    const filename = `${uuid}.${ext}`;
    const filePath = buildPath(module, filename);
    await uploadFile(slug, filePath, buffer, mime);

    const [media] = await tenantDb.insert(schema.media).values({
      filename,
      originalName:     file.name,
      mimeType:         mime,
      size:             file.size,
      path:             filePath,
      module:           module as "general" | "website" | "members" | "letters" | "shop",
      uploadedBy:       access.tenantUser.id,
      processingStatus: "bypass",
    }).returning();

    return NextResponse.json({
      id:           media.id,
      url:          publicUrl(slug, filePath),
      path:         filePath,
      filename,
      originalName: file.name,
      mimeType:     mime,
      size:         file.size,
      variants:     null,
    });
  }

  // ── Pipeline gambar: generate hanya variant yang dibutuhkan per modul ────────
  const variantKeys  = getVariantsForModule(module);
  const now      = new Date();
  const basePath = `${module}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;

  const variantPaths: Record<string, string> = {};
  const uploadedPaths: string[] = [];
  let allVariants: Awaited<ReturnType<typeof processImage>> = {};

  try {
    allVariants = await processImage(buffer, variantKeys, {
      originalMaxWidth: module === "akun" ? 1600 : undefined,
    });
    await Promise.all(
      variantKeys.map(async (name) => {
        const output = allVariants[name];
        // Tidak ada output = sengaja dilewati (sumber terlalu kecil untuk variant
        // ini tanpa upscale, lihat fitsWithoutUpscale di image-processor.ts) —
        // BUKAN error. "original" selalu ada, jadi tidak pernah semua variant kosong.
        if (!output) return;
        const filePath = `${basePath}/${uuid}${VARIANT_SUFFIXES[name]}.webp`;
        await uploadFile(slug, filePath, output, "image/webp");
        variantPaths[name] = filePath;
        uploadedPaths.push(filePath);
      }),
    );
  } catch (err) {
    // Rollback: hapus variant yang sudah terupload
    await Promise.allSettled(uploadedPaths.map(p => deleteFile(slug, p)));
    console.error("Image upload pipeline failed:", err);
    const msg = err instanceof Error ? err.message : "Gagal memproses gambar";
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  // Primary path: prioritas large → medium → thumbnail → square-large → square → profile → original
  const primaryKey  = PATH_PRIORITY.find(k => variantPaths[k]) ?? variantKeys[0];
  const primaryPath = variantPaths[primaryKey];
  const filename    = path.basename(primaryPath);

  const [media] = await tenantDb.insert(schema.media).values({
    filename,
    originalName:        file.name,
    mimeType:            "image/webp",
    originalMime:        file.type,
    size:                (allVariants[primaryKey]?.length ?? 0),
    path:                primaryPath,
    module:              module as "general" | "website" | "members" | "letters" | "shop",
    uploadedBy:          access.tenantUser.id,
    variants:            variantPaths,
    processingStatus:    "done",
    originalExpiresAt:   new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
  }).returning();

  const resolvedVariants = Object.fromEntries(
    Object.entries(variantPaths).map(([k, v]) => [k, publicUrl(slug, v)]),
  );

  return NextResponse.json({
    id:           media.id,
    url:          publicUrl(slug, primaryPath),
    path:         primaryPath,
    filename,
    originalName: file.name,
    mimeType:     "image/webp",
    size:         (allVariants[primaryKey]?.length ?? 0),
    variants:     resolvedVariants,
  });
}
