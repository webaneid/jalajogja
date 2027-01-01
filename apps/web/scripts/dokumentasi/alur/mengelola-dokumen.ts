import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF") });

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/dokumen/kategori");
    await page.getByPlaceholder("Misal: SOP Sekretaris").fill("Panduan Kerja");
    await foto("1-kategori", { tandai: [b.tombol("Tambah Kategori")] });
    await b.tombol("Tambah Kategori").click();
    await b.teks(/^Panduan Kerja$/).waitFor();
    await buka("/dokumen/semua");
    await foto("2-tambah-dokumen", { tandai: [b.tombol("Tambah Dokumen")] });
    await b.tautan("Tambah Dokumen").click();
    await page.waitForURL(/dokumen\/new$/);
    await page.waitForLoadState("networkidle");
    await page.locator("#title").fill("Panduan Kerja Sekretaris");
    await page.locator("#description").fill("Urutan kerja sekretaris dari surat masuk sampai arsip.");
    await page.locator("input[type=file]").first().setInputFiles(pdf("panduan-sekretaris.pdf"));
    await b.tombol("Ganti").waitFor();
    await b.pilih("Tanpa kategori", "Panduan Kerja");
    await foto("3-isi-dokumen", { tandai: [b.tombol("Simpan Dokumen")] });
    await b.tombol("Simpan Dokumen").click();
    await page.waitForURL(/dokumen\/[0-9a-f-]{36}/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await foto("4-halaman-dokumen");
    const judul = b.teks(/^Riwayat Versi/);
    await page.getByPlaceholder("Catatan versi baru (opsional)").fill("Tambah bab arsip");
    await foto("5-versi-baru", { mulai: judul, tandai: [b.tombol("Upload Versi Baru")] });
    await page.locator("input[type=file]").last().setInputFiles(pdf("panduan-sekretaris-2.pdf"));
    await b.teks("v2").waitFor({ timeout: 20000 });
    await foto("6-riwayat-versi", { mulai: judul });
  },
};
export default alur;
