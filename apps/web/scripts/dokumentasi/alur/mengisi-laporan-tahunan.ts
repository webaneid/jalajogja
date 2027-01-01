import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { laporan } = await isiKerja();
    await buka(`/laporan/${laporan}`);
    await foto("1-tambah-kegiatan", { mulai: b.nampak(page.getByRole("navigation").filter({ hasText: "Evaluasi Program" })), tandai: [b.tautan("Tambah Kegiatan / Rapat")] });
    await b.tautan("Tambah Kegiatan / Rapat").click();
    await page.waitForURL(/kegiatan\/new$/);
    await page.waitForLoadState("networkidle");
    await b.pilih("Pilih program...", "Kontribusi").catch(async () => { await page.locator("[cmdk-input]").last().fill("IV"); await page.locator("[cmdk-item]").filter({ hasText: "IV." }).first().click(); });
    await page.waitForTimeout(400);
    await b.nampak(page.locator("label, div").filter({ hasText: /^Bentuk kontribusi/ }).last().locator("xpath=ancestor-or-self::*[.//input][1]").locator("input")).fill("Bantuan buku perpustakaan");
    await page.locator("input[type=date]").first().fill("2026-08-17");
    await foto("2-isi-kegiatan");
    await b.unggahMedia("Tambah foto", await fotoContoh("Bantuan Buku", "#166534", 1200, 900));
    await page.waitForTimeout(600);
    await foto("3-foto-dan-simpan", { mulai: b.teks(/^Foto dokumentasi/), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.waitForURL(/laporan\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await b.tautan("Profil").click();
    await page.waitForURL(/tab=profil/);
    await page.waitForLoadState("networkidle");
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("4-profil", { mulai: b.nampak(page.getByRole("heading", { name: "Identitas Organisasi" })) });
    await b.tautan("Administrasi & Keuangan").click();
    await page.waitForURL(/tab=administrasi/);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Saldo Awal Tahun").fill("5000000");
    await page.getByLabel("Iuran Anggota", { exact: true }).fill("12000000");
    await page.getByLabel("Pengeluaran Program Kerja").fill("7500000");
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("5-keuangan", { mulai: b.nampak(page.getByRole("heading", { name: /^Pengelolaan Keuangan/ })) });
    await b.tombol("Simpan").click();
    await b.teks("Tersimpan").waitFor();
    await b.tautan("Capaian & Rencana").click();
    await page.waitForURL(/tab=rencana/);
    await page.waitForLoadState("networkidle");
    await b.tombol("Tambah rencana").click();
    await page.getByLabel("Rencana Kegiatan").fill("Silaturahmi Nasional");
    await page.getByLabel("Target / Sasaran").fill("150 anggota hadir");
    await page.getByLabel("Waktu Pelaksanaan").fill("Februari 2027");
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("6-rencana", { mulai: b.nampak(page.getByRole("heading", { name: /^Rencana Tindak Lanjut/ })), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.teks("Tersimpan").waitFor();
  },
};
export default alur;
