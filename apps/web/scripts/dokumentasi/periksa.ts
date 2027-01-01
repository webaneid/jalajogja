/** Pemeriksaan isi dokumentasi, tanpa server: bun run scripts/dokumentasi/periksa.ts */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { DAFTAR_ISI, panduanPembaca, SEMUA_PANDUAN } from "@/content/dokumentasi/daftar-isi";
import ukuran from "@/content/dokumentasi/ukuran-gambar.json";

const ISI = "content/dokumentasi", GAMBAR = "public/gambar-dokumentasi", MAKS_KB = 150;
const salah: string[] = [];
const ganda = (apa: string, daftar: string[]) => { for (const x of new Set(daftar.filter((v, i) => daftar.indexOf(v) !== i))) salah.push(`${apa} ganda: ${x}`); };

const slugs = SEMUA_PANDUAN.map((p) => p.slug);
ganda("slug", slugs);
for (const p of DAFTAR_ISI) {
  ganda(`${p.id}: id kelompok`, p.kelompok.map((k) => k.id));
  const isi = panduanPembaca(p).map((g) => `${g.slug}.ts`), berkas = readdirSync(`${ISI}/panduan/${p.id}`).filter((f) => f !== "daftar.ts");
  for (const f of berkas) if (!isi.includes(f)) salah.push(`tidak ada di daftar isi: ${p.id}/${f}`);
  for (const f of isi) if (!berkas.includes(f)) salah.push(`berkas di folder yang salah: ${f} seharusnya di ${p.id}/`);
}

const terpakai = new Set<string>();
for (const p of SEMUA_PANDUAN) {
  if (!/^[a-z0-9-]+$/.test(p.slug)) salah.push(`slug tidak sah: ${p.slug}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.diperbarui)) salah.push(`${p.slug}: tanggal tidak sah`);
  ganda(`${p.slug}: id bagian`, p.bagian.map((b) => b.id));
  for (const [, tujuan] of JSON.stringify(p).matchAll(/\]\(([^)]*)\)/g)) if (!slugs.includes(tujuan!) && !(tujuan!.startsWith("/") && existsSync(`app/(situs)${tujuan}/page.tsx`))) salah.push(`${p.slug}: tautan mati ke "${tujuan}"`);
  for (const g of p.bagian.flatMap((b) => [b.gambar, ...(b.langkah ?? []).map((l) => l.gambar)])) {
    if (!g) continue;
    if (!g.alt.trim()) salah.push(`${p.slug}: ${g.berkas} tanpa teks alternatif`);
    for (const k of [`${p.slug}/${g.berkas}`, ...(g.hanyaKomputer ? [] : [`${p.slug}/${g.berkas}-hp`])]) {
      terpakai.add(k);
      const berkas = `${GAMBAR}/${k}.webp`;
      if (!existsSync(berkas)) salah.push(`gambar tidak ada: ${k}`);
      else if (statSync(berkas).size > MAKS_KB * 1024) salah.push(`gambar lebih dari ${MAKS_KB} KB: ${k}`);
      if (!(k in ukuran)) salah.push(`ukuran gambar belum tercatat: ${k}`);
    }
  }
}

const semuaBerkas = (d: string) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${e.parentPath}/${e.name}`);
for (const f of semuaBerkas(GAMBAR)) if (!terpakai.has(f.slice(GAMBAR.length + 1).replace(/\.webp$/, ""))) salah.push(`gambar tidak dipakai: ${f}`);
// Pembaca hanya mengenal nama Jalakarta
const teks = [...semuaBerkas(ISI), ...semuaBerkas("app/dokumentasi"), ...semuaBerkas("components/dokumentasi")];
for (const f of [...teks, ...semuaBerkas(GAMBAR)]) if (/jalajogja/i.test(f)) salah.push(`nama lama di nama berkas: ${f}`);
for (const f of teks) if (/jalajogja/i.test(readFileSync(f, "utf8"))) salah.push(`nama lama di isi: ${f}`);

console.log(salah.length ? salah.map((s) => `GAGAL ${s}`).join("\n") : `ok: ${slugs.length} panduan, ${terpakai.size} gambar`);
process.exit(salah.length ? 1 : 0);
