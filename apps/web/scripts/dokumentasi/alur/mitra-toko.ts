import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { ajukanMitra } from "../produsen-contoh";

// BELUM dipakai: tombol Setujui selalu gagal (docs/temuan-dokumentasi.md nomor 29). Jalankan lagi sesudah diperbaiki.
const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await ajukanMitra();
    await buka("/toko/mitra");
    await foto("1-pengajuan", { tandai: [b.tombol("Setujui"), b.tombol("Tolak")] });
    await b.tombol("Setujui").click();
    await b.teks("Mitra Aktif (1)").waitFor();
    await b.teks("Mitra Aktif (1)").click();
    await foto("2-mitra-aktif", { tandai: [b.tombol("Suspend")] });
    await b.tombol("Suspend").click();
    await page.getByPlaceholder("Alasan suspend...").fill("Produk tidak sesuai foto.");
    await foto("3-suspend");
  },
};
export default alur;
