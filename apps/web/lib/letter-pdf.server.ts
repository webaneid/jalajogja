import "server-only";
// Render HTML surat → PDF. Tanpa JavaScript, hanya sumber gambar/font yang dikenal,
// dan paling banyak 2 Chromium sekaligus (sisanya antre).

import { chromium } from "playwright";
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

export async function renderLetterPdf(html: string, paperSize: string): Promise<Buffer> {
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
    return Buffer.from(await page.pdf({ ...paperFormat(paperSize), printBackground: true }));
  } finally {
    await browser?.close().catch(() => {});
    const next = queue.shift();
    if (next) next(); else running--;
  }
}
