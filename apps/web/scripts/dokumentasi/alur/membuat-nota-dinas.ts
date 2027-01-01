import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/nota");
    await foto("1-nota-baru", { tandai: [b.tautan("Nota Dinas Baru")] });
    await b.tautan("Nota Dinas Baru").click();
    await page.waitForURL(/nota\/new$/);
    await page.waitForLoadState("networkidle");
    await page.getByPlaceholder("mis. 001/UD/IKPMJogja/IV/2026").fill("001/ND/FCN/I/2027");
    await page.getByPlaceholder("Perihal surat").fill("Laporan kas bulan Desember");
    await page.getByPlaceholder("Ketik nama penerima / instansi...").fill("Fauzan");
    await page.getByRole("button", { name: /Fauzan Azhari/ }).first().dispatchEvent("mousedown");
    await foto("2-isi-nota", { mulai: b.teks("Nomor Surat") });
    const isi = b.nampak(page.locator("[contenteditable=true]"));
    await isi.click();
    await page.keyboard.type("Mohon menyiapkan laporan kas Desember untuk rapat pengurus.");
    await page.waitForTimeout(1200);
    await foto("3-isi-pesan", { mulai: b.teks(/^Isi Surat$/) });
    // Penyimpanan pertama selalu menjadi draft; "Kirim Surat" ditekan di halaman berikutnya
    await b.tombol("Simpan Draft").click();
    await page.waitForURL(/nota\/[0-9a-f-]{36}/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await foto("4-kirim", { tandai: [b.tombol("Kirim Surat")] });
    await b.tombol("Kirim Surat").click();
    await b.teks(/^Terkirim$/).waitFor();
    await foto("5-terkirim");
  },
};
export default alur;
