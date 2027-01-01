/**
 * Ambil ulang screenshot dokumentasi dari organisasi contoh. Server lokal harus menyala:
 *   BETTER_AUTH_URL=http://localhost:6230 NEXT_PUBLIC_APP_URL=http://localhost:6230 bunx next dev --turbopack --port 6230
 *   ALAMAT=http://localhost:6230 bun run --preload ./scripts/stub-server-only.ts scripts/dokumentasi/ambil-gambar.ts cara-menambah-anggota [slug lain...]
 * LAYAR=desktop melewati versi HP (untuk mencoba alur baru).
 * Organisasi contoh dibuat ulang setiap kali jalan. Lihat semua gambar sebelum commit.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium, type Locator, type Page } from "playwright";
import sharp from "sharp";
import { buatOrganisasi, emailPengurus, SLUG, type Peran } from "./organisasi-contoh";

const ALAMAT = process.env.ALAMAT ?? "http://localhost:6230";
if (!["localhost", "127.0.0.1"].includes(new URL(ALAMAT).hostname)) throw new Error("Hanya untuk server lokal.");
const UKURAN = "content/dokumentasi/ukuran-gambar.json";

export type Alat = {
  page: Page;
  hp: boolean;
  password: string;
  buka: (path: string) => Promise<void>;
  /** Ambil gambar; `tandai` diberi kotak merah. `mulai` = elemen yang harus berada di atas layar. */
  /** Ganti tulisan yang tidak boleh terlihat (kode, tautan undangan) sebelum difoto. */
  samarkan: (bagian: Locator, tulisan: string) => Promise<void>;
  foto: (nama: string, opsi?: { tandai?: Locator[]; mulai?: Locator }) => Promise<void>;
};
export type Alur = { peran: Peran; jalan: (alat: Alat) => Promise<void> };

const daftar = process.argv.slice(2);
if (!daftar.length || daftar.some((s) => !/^[a-z0-9-]+$/.test(s))) throw new Error("Sebutkan slug panduan.");
const ukuran = JSON.parse(await readFile(UKURAN, "utf8")) as Record<string, [number, number]>;

const browser = await chromium.launch();
const gagal: string[] = [];
try {
  for (const slug of daftar) try {
    const { default: alur } = await import(`./alur/${slug}.ts`) as { default: Alur };
    await mkdir(`public/gambar-dokumentasi/${slug}`, { recursive: true });
    for (const k of Object.keys(ukuran)) if (k.startsWith(`${slug}/`)) delete ukuran[k];

    for (const hp of process.env.LAYAR === "desktop" ? [false] : [false, true]) {
      const { password } = await buatOrganisasi();
      const context = await browser.newContext(hp
        ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "id-ID", timezoneId: "Asia/Jakarta" }
        : { viewport: { width: 1280, height: 800 }, locale: "id-ID", timezoneId: "Asia/Jakarta" });
      const page = await context.newPage();
      page.setDefaultTimeout(12_000);
      await page.goto(`${ALAMAT}/app/login`, { waitUntil: "load" });
      // Login dibatasi per beberapa detik: tunggu lalu coba lagi
      let status = 429;
      for (let coba = 0; coba < 10 && status === 429; coba++) {
        if (coba) await page.waitForTimeout(4000);
        status = await page.evaluate(async (data) => (await fetch("/api/auth/sign-in/email", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
        })).status, { email: emailPengurus(alur.peran), password });
      }
      if (status !== 200) throw new Error(`login ${status}`);

      await alur.jalan({
        page, hp, password,
        samarkan: (bagian, tulisan) => bagian.evaluate((el, t) => { el.textContent = t; }, tulisan),
        buka: async (path) => { await page.goto(`${ALAMAT}/app/${SLUG}${path}`, { waitUntil: "load" });
          await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {}); // peta tidak pernah selesai memuat
        },
        foto: async (nama, { tandai = [], mulai } = {}) => {
          // Lencana mode dev bukan bagian aplikasi
          await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" });
          await page.waitForTimeout(400);
          if (mulai) await mulai.evaluate((el) => {
            el.scrollIntoView({ block: "start" });
            for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && p.scrollTop > 0) { p.scrollTop -= 24; break; }
          });
          // Yang ditandai harus masuk layar: geser secukupnya bila masih di bawah
          await tandai.at(-1)?.evaluate((el) => {
            const kurang = el.getBoundingClientRect().bottom + 24 - window.innerHeight;
            if (kurang <= 0) return;
            for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && getComputedStyle(p).overflowY !== "visible") { p.scrollTop += kurang; break; }
          });
          for (const t of tandai) {
            const b = await t.boundingBox();
            if (!b) throw new Error(`${nama}: yang ditandai tidak terlihat`);
            await page.evaluate((b) => {
              const d = document.createElement("div");
              d.className = "tanda-dokumentasi";
              d.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border:3px solid #e11d48;border-radius:10px;left:${b.x - 6}px;top:${b.y - 6}px;width:${b.width + 12}px;height:${b.height + 12}px`;
              document.body.append(d);
            }, b);
          }
          const kunci = `${slug}/${nama}${hp ? "-hp" : ""}`;
          const { data, info } = await sharp(await page.screenshot()).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
          await writeFile(`public/gambar-dokumentasi/${kunci}.webp`, data);
          ukuran[kunci] = [info.width, info.height];
          await page.evaluate(() => document.querySelectorAll(".tanda-dokumentasi").forEach((d) => d.remove()));
          console.log(`${kunci}.webp ${Math.round(data.length / 1024)} KB`);
        },
      });
      await context.close();
    }
    await writeFile(UKURAN, `${JSON.stringify(Object.fromEntries(Object.entries(ukuran).sort()), null, 2)}\n`);
  } catch (e) {
    gagal.push(slug);
    console.error(`GAGAL ${slug}:`, e instanceof Error ? e.message : e);
  }
} finally {
  await browser.close();
}
if (gagal.length) console.error(`Belum berhasil: ${gagal.join(" ")}`);
process.exit(gagal.length ? 1 : 0);
