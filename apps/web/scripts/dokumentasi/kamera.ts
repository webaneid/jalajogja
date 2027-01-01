/** Kamera pura-pura untuk browser penguji: isinya video satu gambar QR. */
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { generateQrDataUrl } from "@/lib/qr-code";

export const KAMERA = join(tmpdir(), "kamera-dokumentasi.mjpeg");

export async function arahkanKameraKe(isi: string) {
  const qr = await sharp(Buffer.from((await generateQrDataUrl(isi)).split(",")[1]!, "base64")).resize(160).toBuffer();
  const bingkai = await sharp({ create: { width: 640, height: 480, channels: 3, background: "#e5e7eb" } }).composite([{ input: qr }]).jpeg().toBuffer();
  await writeFile(KAMERA, Buffer.concat(Array.from({ length: 30 }, () => bingkai)));
}
