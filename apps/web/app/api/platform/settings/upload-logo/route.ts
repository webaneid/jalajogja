import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getPlatformSessionFromRequest } from "@/lib/platform-auth";
import { ensurePlatformBucket, uploadPlatformFile, platformPublicUrl } from "@/lib/minio";

export const dynamic = "force-dynamic";

// Upload logo default IKPM (branding platform-wide) — bukan bagian modul media
// tenant, tidak ada variant/versioning. Path fixed → selalu overwrite.
export async function POST(req: NextRequest) {
  const session = await getPlatformSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: "Tidak ada akses." }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 400 });
  }

  // kind=brand → logo Jalakarta (owner/admin saja); tanpa kind → logo default kartu anggota
  const brand = form.get("kind") === "brand";
  if (brand && session.role === "staff") return NextResponse.json({ error: "Tidak ada akses." }, { status: 403 });
  if (file.size > 2 * 1024 * 1024) return NextResponse.json({ error: "Ukuran logo maksimal 2 MB." }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  let processed: Buffer;
  try {
    processed = await sharp(buffer)
      .resize(480, 480, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "File bukan gambar yang valid." }, { status: 400 });
  }

  const path = brand ? "branding/jalakarta-logo.webp" : "branding/logo.webp";
  await ensurePlatformBucket();
  await uploadPlatformFile(path, processed, "image/webp");

  return NextResponse.json({ url: `${platformPublicUrl(path)}?v=${Date.now()}` });
}
