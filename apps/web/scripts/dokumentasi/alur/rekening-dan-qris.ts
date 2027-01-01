import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/settings/payment");
    await b.teks("Tambah Rekening").click();
    await page.getByPlaceholder("BCA, BRI, Mandiri, dll.").last().fill("Bank Contoh Syariah");
    await page.getByPlaceholder("1234567890").last().fill("9876543210");
    await page.getByPlaceholder("IKPM Yogyakarta").last().fill("Forum Contoh Nusantara");
    await foto("1-tambah-rekening", { mulai: page.getByPlaceholder("BCA, BRI, Mandiri, dll.").last(), tandai: [b.tombol("Simpan Rekening")] });
    await b.tombol("Simpan Rekening").click(); await b.sepi();
    await b.teks("Tambah QRIS").click();
    await foto("2-tambah-qris", { mulai: b.teks(/^QRIS$/), tandai: [b.teks(/Upload gambar QRIS/)] });
    await foto("3-kode-unik", { mulai: b.teks("Kode Unik Transaksi") });
  },
};
export default alur;
