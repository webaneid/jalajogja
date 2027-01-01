import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/keluar");
    await foto("1-catat-surat-lama", { tandai: [b.tautan("Catat Surat Lama")] });
    await b.tautan("Catat Surat Lama").click();
    await page.waitForURL(/keluar\/lama$/);
    await page.waitForLoadState("networkidle");
    await page.getByPlaceholder("Ketik persis seperti di surat").fill("012/SK/FCN/VIII/2025");
    await b.nampak(page.locator("input[type=date]")).fill("2025-08-17");
    await page.getByPlaceholder("Perihal surat").fill("Pengangkatan Pengurus Divisi");
    await page.getByPlaceholder(/Ketik nama tujuan/).fill("Pengurus Divisi");
    await page.getByRole("heading", { name: /Catat Surat Keluar Lama/ }).click();
    await page.waitForTimeout(300);
    await foto("2-isi-data", { tandai: [b.tombol("Simpan Data Lama")] });
    await b.tombol("Simpan Data Lama").click();
    await page.waitForURL(/keluar(\/[0-9a-f-]{36})?$/, { timeout: 20000 });
    await buka("/letters/rekap");
    await b.pilih("Tahun 2027", "2026");
    await page.waitForURL(/2026/);
    await page.waitForLoadState("networkidle");
    await foto("3-rekap");
    await foto("4-per-jenis", { mulai: b.teks("Per Jenis Surat") });
  },
};
export default alur;
