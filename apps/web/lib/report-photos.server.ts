import "server-only";
// Foto untuk PDF laporan: diperkecil ke JPEG. WebP disimpan tanpa kompresi oleh Chromium sehingga PDF membengkak.
import sharp from "sharp";
import { isAllowedPdfResource } from "@/lib/letter-pdf.server";

async function toJpegData(url: string, width = 900): Promise<string | null> {
  if (!isAllowedPdfResource(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > 15_000_000) return null;
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer())).rotate()
      .resize({ width, height: Math.round(width * 1.6), fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 76, mozjpeg: true }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

/** id → data URL; foto yang gagal diambil dilewati. */
export async function pdfPhotos(items: { id: string; url: string }[]) {
  const result = new Map<string, string>();
  for (let i = 0; i < items.length; i += 6) {
    await Promise.all(items.slice(i, i + 6).map(async ({ id, url }) => {
      const data = await toJpegData(url);
      if (data) result.set(id, data);
    }));
  }
  return result;
}

/** Foto sampul: setajam cetak satu halaman penuh. */
export const pdfCoverPhoto = (url: string) => toJpegData(url, 1654);
