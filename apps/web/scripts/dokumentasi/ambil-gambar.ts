/**
 * Ambil ulang screenshot dokumentasi dari organisasi contoh. Server lokal harus menyala:
 *   BETTER_AUTH_URL=http://localhost:6230 NEXT_PUBLIC_APP_URL=http://localhost:6230 bunx next dev --turbopack --port 6230
 *   ALAMAT=http://localhost:6230 bun run --preload ./scripts/stub-server-only.ts scripts/dokumentasi/ambil-gambar.ts cara-menambah-anggota [slug lain...]
 * LAYAR=desktop atau LAYAR=hp mengambil satu ukuran saja (untuk mencoba alur baru).
 * Organisasi contoh dibuat ulang setiap kali jalan. Lihat semua gambar sebelum commit.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import sharp from "sharp";
import { KAMERA } from "./kamera";
import { buatOrganisasi, emailNama, emailPengurus, namaSungguhan, SLUG, type AnggotaBerakun, type Peran } from "./organisasi-contoh";

const ALAMAT = process.env.ALAMAT ?? "http://localhost:6230";
if (!["localhost", "127.0.0.1"].includes(new URL(ALAMAT).hostname)) throw new Error("Hanya untuk server lokal.");
const UKURAN = "content/dokumentasi/ukuran-gambar.json";

export type Alat = {
  page: Page;
  hp: boolean;
  password: string;
  buka: (path: string) => Promise<void>;
  /** Buka halaman website organisasi contoh, mis. "/produk". */
  bukaPublik: (path: string) => Promise<void>;
  /** Kode 6 digit terakhir yang dikirim ke nomor atau email ini (lihat penampung-pesan.ts). */
  kode: (ke: string) => Promise<string>;
  /** Isi pesan terakhir yang dikirim ke nomor atau email ini. */
  pesan: (ke: string) => Promise<string>;
  /** Ambil gambar; `tandai` diberi kotak merah. `mulai` = elemen yang harus berada di atas layar. */
  /** Ganti tulisan yang tidak boleh terlihat (kode, tautan undangan) sebelum difoto. */
  samarkan: (bagian: Locator, tulisan: string) => Promise<void>;
  foto: (nama: string, opsi?: { tandai?: Locator[]; mulai?: Locator }) => Promise<void>;
};
/** `peran` = pengurus di dashboard, `anggota` = anggota di website. Keduanya kosong = pengunjung tanpa akun. */
export type Alur = { peran?: Peran; anggota?: AnggotaBerakun; jalan: (alat: Alat) => Promise<void> };

const daftar = process.argv.slice(2);
if (!daftar.length || daftar.some((s) => !/^[a-z0-9-]+$/.test(s))) throw new Error("Sebutkan slug panduan.");
const ukuran = JSON.parse(await readFile(UKURAN, "utf8")) as Record<string, [number, number]>;

const asli = await namaSungguhan();
const pesan = async (ke: string) => {
  const cari = ke.includes("@") ? ke : ke.replace(/\D/g, "");
  for (let i = 0; i < 25; i++) {
    const semua = await (await fetch("http://127.0.0.1:6231/pesan")).json() as { ke: string; isi: string }[];
    const p = semua.findLast((x) => x.ke === cari);
    if (p) return p.isi;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Tidak ada pesan untuk ${ke}`);
};

// Kamera pura-pura: alur menulis video QR ke berkas ini (lihat alur/check-in-event.ts)
const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${KAMERA}`] });
const gagal: string[] = [];
try {
  for (const slug of daftar) try {
    const { default: alur } = await import(`./alur/${slug}.ts`) as { default: Alur };
    await mkdir(`public/gambar-dokumentasi/${slug}`, { recursive: true });
    for (const k of Object.keys(ukuran)) if (k.startsWith(`${slug}/`)) delete ukuran[k];

    for (const hp of process.env.LAYAR === "desktop" ? [false] : process.env.LAYAR === "hp" ? [true] : [false, true]) {
      const { password } = await buatOrganisasi();
      await fetch("http://127.0.0.1:6231/kosongkan").catch(() => {});
      const context = await browser.newContext(hp
        ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "id-ID", timezoneId: "Asia/Jakarta" }
        : { viewport: { width: 1280, height: 800 }, locale: "id-ID", timezoneId: "Asia/Jakarta" });
      const page = await context.newPage();
      page.setDefaultTimeout(12_000);
      const email = alur.peran ? emailPengurus(alur.peran) : alur.anggota ? emailNama(alur.anggota) : null;
      if (email) await page.goto(`${ALAMAT}/app/login`, { waitUntil: "load" });
      // Login dibatasi per beberapa detik: tunggu lalu coba lagi
      let status = email ? 429 : 200;
      for (let coba = 0; coba < 10 && status === 429; coba++) {
        if (coba) await page.waitForTimeout(4000);
        status = await page.evaluate(async (data) => (await fetch("/api/auth/sign-in/email", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
        })).status, { email: email!, password });
      }
      if (status !== 200) throw new Error(`login ${status}`);

      await alur.jalan({
        page, hp, password,
        samarkan: (bagian, tulisan) => bagian.evaluate((el, t) => { el.textContent = t; }, tulisan),
        buka: async (path) => { await page.goto(`${ALAMAT}/app/${SLUG}${path}`, { waitUntil: "load" });
          await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {}); // peta tidak pernah selesai memuat
        },
        bukaPublik: async (path) => { await page.goto(`${ALAMAT}/${SLUG}${path}`, { waitUntil: "load" });
          await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
        },
        pesan,
        kode: async (ke) => /\b\d{6}\b/.exec((await pesan(ke)).replace(/<[^>]+>/g, " "))?.[0] ?? Promise.reject(new Error("Kode tidak ditemukan")),
        foto: async (nama, { tandai = [], mulai } = {}) => {
          // Lencana mode dev bukan bagian aplikasi
          await page.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" });
          await page.waitForTimeout(400);
          if (mulai) await mulai.evaluate((el) => {
            el.scrollIntoView({ block: "start" });
            for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && p.scrollTop > 0) { p.scrollTop -= p === document.documentElement ? 110 : 24; break; }
            // Dashboard menggulung isinya sendiri; halaman luarnya tidak ikut bergeser
            if (location.pathname.startsWith("/app/")) window.scrollTo(0, 0);
          });
          // Yang ditandai harus masuk layar: geser secukupnya bila masih di bawah
          await tandai.at(-1)?.evaluate((el) => {
            const k = el.getBoundingClientRect();
            if (k.top < 70 && !el.closest("header, nav, aside")) { el.scrollIntoView({ block: "center" }); return; }
            const menuBawah = window.innerWidth < 640 && !el.closest("[role=dialog],[role=alertdialog],nav,header") ? 80 : 0;
            const kurang = k.bottom + 24 + menuBawah - window.innerHeight;
            if (kurang <= 0) return;
            for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight && getComputedStyle(p).overflowY !== "visible") { p.scrollTop += kurang; return; }
            window.scrollBy({ top: kurang, behavior: "instant" });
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
          // Alamat komputer lokal ditampilkan seperti di situs sungguhan
          await page.evaluate(() => {
            const ganti = (t: string) => t.replace(/(http:\/\/)?localhost:6230/g, (_, h) => (h ? "https://jalakarta.com" : "jalakarta.com"));
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent?.includes("localhost:6230")) n.textContent = ganti(n.textContent);
            document.querySelectorAll<HTMLInputElement>("input[readonly]").forEach((i) => { if (i.value.includes("localhost:6230")) i.value = ganti(i.value); });
          });
          // Peta Google hanya jalan di alamat yang terdaftar: kotak pesannya disembunyikan
          await page.evaluate(() => document.querySelectorAll<HTMLElement>(".gm-err-container").forEach((x) => { (x.closest<HTMLElement>(".gm-style")?.parentElement ?? x.parentElement!.parentElement!).style.display = "none"; }));
          // Database lokal berisi orang sungguhan: batal bila ada yang terlihat di layar
          const bocor = await page.evaluate((nama) => {
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            const r = document.createRange();
            for (let n = w.nextNode(); n; n = w.nextNode()) {
              const t = (n.textContent ?? "").trim().toLowerCase();
              if (!t || t === "forcreator") continue; // nama salah satu desain footer, bukan data
              const ada = nama.find((x) => t.includes(x));
              if (!ada) continue;
              r.selectNodeContents(n);
              const b = r.getBoundingClientRect();
              if (b.width && b.bottom > 0 && b.top < innerHeight) return ada;
            }
            return null;
          }, asli);
          if (bocor) throw new Error(`${nama}: ada data asli di layar`);
          const kunci = `${slug}/${nama}${hp ? "-hp" : ""}`;
          const { data, info } = await sharp(await page.screenshot()).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
          await writeFile(`public/gambar-dokumentasi/${kunci}.webp`, data);
          ukuran[kunci] = [info.width, info.height];
          await page.evaluate(() => document.querySelectorAll(".tanda-dokumentasi").forEach((d) => d.remove()));
          console.log(`${kunci}.webp ${Math.round(data.length / 1024)} KB`);
        },
      }).catch(async (e) => { await page.screenshot({ path: join(tmpdir(), `gagal-${slug}.png`) }).catch(() => {}); throw e; }); // layar terakhir, untuk mencari sebabnya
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
