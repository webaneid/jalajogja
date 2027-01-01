import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/pengaturan");
    await b.pilih("Pilih lama masa", "3 tahun");
    await foto("1-lama-masa", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.getByText("Tersimpan.").waitFor();
    await buka("/pengurus/periode");
    await foto("2-daftar-periode", { tandai: [b.tautan("Periode Baru")] });
    await b.tautan("Periode Baru").click();
    await page.getByPlaceholder("mis. Periode 2027").fill("Periode 2029–2031");
    await page.locator("input[type=date]").first().fill("2029-01-01");
    await b.pilih("Tidak disalin", "Periode 2026–2028");
    await foto("3-isi-periode", { tandai: [b.tombol("Buat periode")] });
    await b.tombol("Buat periode").click();
    await page.waitForURL(/pengurus\?term=/);
    await page.getByText("Periode ini belum mulai").waitFor();
    await foto("4-periode-dibuat");
    await buka("/pengurus/periode");
    await foto("5-status", { tandai: [b.baris("Periode 2029–2031")] });
    // Tanggal bertumpuk ditolak
    await buka("/pengurus/periode/baru");
    await page.getByPlaceholder("mis. Periode 2027").fill("Coba");
    await page.locator("input[type=date]").first().fill("2028-01-01");
    await b.tombol("Buat periode").click();
    await page.waitForTimeout(1500);
    console.log("BERTUMPUK:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-400));
  },
};
export default alur;
