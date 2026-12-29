import "server-only";
// Render HTML surat → PDF. Tanpa JavaScript, hanya sumber gambar/font yang dikenal,
// dan paling banyak 2 Chromium sekaligus (sisanya antre).

import { chromium } from "playwright";
import sharp from "sharp";
import { paperFormat } from "@/lib/letter-html";

const MAX_PARALLEL = 2;
const MAX_QUEUE = 10;
let running = 0;
const queue: Array<() => void> = [];

export class PdfBusyError extends Error {}

export function isAllowedPdfResource(url: string): boolean {
  if (url.startsWith("data:")) return true;
  try {
    const u = new URL(url);
    const storage = new URL(process.env.MINIO_PUBLIC_URL ?? "http://localhost:9000");
    return u.origin === storage.origin
      || u.origin === "https://fonts.googleapis.com" || u.origin === "https://fonts.gstatic.com";
  } catch {
    return false;
  }
}

/** Tinggi/lebar gambar footer — dibutuhkan untuk menyediakan ruangnya sebelum render. */
export async function imageRatio(url: string | null | undefined): Promise<number> {
  if (!url || !isAllowedPdfResource(url)) return 0;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
    if (!res.ok || Number(res.headers.get("content-length") ?? 0) > 15_000_000) return 0;
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    return meta.width && meta.height ? meta.height / meta.width : 0;
  } catch {
    return 0;
  }
}

export async function renderLetterPdf(html: string, paperSize: string, extra: { landscape?: boolean } = {}): Promise<Buffer> {
  if (running >= MAX_PARALLEL) {
    if (queue.length >= MAX_QUEUE) throw new PdfBusyError("Antrean PDF penuh.");
    await new Promise<void>((resolve) => queue.push(resolve));   // giliran diwariskan
  } else running++;
  let browser;
  try {
    browser = await chromium.launch({ args: ["--no-sandbox", "--disable-setuid-sandbox"], timeout: 30_000 });
    const context = await browser.newContext({ javaScriptEnabled: false });
    await context.route("**/*", (route) =>
      isAllowedPdfResource(route.request().url()) ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "networkidle", timeout: 30_000 });
    // Margin dikontrol via CSS @page di HTML — jangan set margin di page.pdf() agar tidak dobel
    return Buffer.from(await page.pdf({ ...paperFormat(paperSize), ...extra, printBackground: true }));
  } finally {
    await browser?.close().catch(() => {});
    const next = queue.shift();
    if (next) next(); else running--;
  }
}
