import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/masuk");
    await foto("1-catat-surat", { tandai: [b.tautan("Catat Surat Masuk")] });
    await b.tautan("Catat Surat Masuk").click();
    await page.waitForURL(/masuk\/new$/);
    await page.waitForLoadState("networkidle");
    await page.getByPlaceholder("Ketik persis seperti di surat").fill("017/YCM/XII/2026");
    await page.getByPlaceholder("Perihal surat").fill("Undangan Milad Yayasan");
    await page.getByPlaceholder("Ketik nama pengirim / instansi...").fill("Yayasan");
    await page.getByRole("button", { name: /Yayasan Contoh Madani/ }).first().dispatchEvent("mousedown");
    await page.getByPlaceholder("Ringkasan isi surat (opsional)").fill("Mengundang dua perwakilan forum pada 20 Januari 2027.");
    await page.locator("input[type=file]").first().setInputFiles({ name: "undangan-milad.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF") });
    await foto("2-isi-form", { tandai: [b.tombol("Catat Surat Masuk")] });
    await b.tombol("Catat Surat Masuk").click();
    await page.waitForURL(/masuk\/[0-9a-f-]{36}/, { timeout: 20000 });
    await b.teks("Disposisi").waitFor();
    await foto("3-halaman-surat");
    await b.pilih("Tambah penerima", "Fauzan");
    await page.getByPlaceholder("Instruksi, mis. buat laporan keuangan").fill("Hadiri bersama satu pengurus lain");
    await page.getByLabel("Batas waktu").fill("2027-01-20");
    await foto("4-disposisi", { mulai: b.teks(/^Disposisi$/), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.tombol("Tandai selesai").waitFor();
    await foto("5-tercatat", { mulai: b.teks(/^Disposisi$/) });
  },
};
export default alur;
