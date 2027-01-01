import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/finance/jurnal");
    await foto("1-daftar-jurnal", { tandai: [b.tautan("Jurnal Manual")] });
    await b.tautan("Jurnal Manual").click();
    await page.getByPlaceholder("Deskripsi jurnal").fill("Setor kas tunai ke rekening bank");
    const pilih = page.locator("select:visible"), nilai = page.locator("input[type=number]:visible");
    await pilih.nth(0).selectOption({ label: "1102 · Bank" }); await nilai.nth(0).fill("500000");
    await pilih.nth(2).selectOption({ label: "1101 · Kas Tunai" }); await nilai.nth(1).fill("500000");
    await foto("2-isi-jurnal", hp ? { mulai: b.teks("Entri Jurnal"), tandai: [b.tombol("Simpan Jurnal")] } : { tandai: [b.tombol("Simpan Jurnal")] });
    await b.tombol("Simpan Jurnal").click();
    await page.waitForURL(/finance\/jurnal$/);
    await b.teks("Setor kas tunai ke rekening bank").waitFor();
    await foto("3-hasil", { tandai: [hp ? b.teks("Setor kas tunai ke rekening bank") : b.baris("Setor kas tunai ke rekening bank")] });
  },
};
export default alur;
