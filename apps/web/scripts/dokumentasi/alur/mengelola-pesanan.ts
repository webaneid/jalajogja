import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page), id = await isiTransaksi();
    await buka("/toko/pesanan");
    await foto("1-daftar-pesanan");
    await buka(`/toko/pesanan/invoice/${id[0]}`);
    await foto("2-belum-lunas", { tandai: hp ? [] : [b.teks("Menunggu Verifikasi")] });
    await foto("3-buka-invoice", { mulai: b.teks("Pengiriman & Fulfillment"), tandai: [b.tautan("Buka Invoice")] });
    await buka("/toko/pesanan/new");
    await page.getByPlaceholder("Cari anggota / akun publik, atau ketik manual...").fill("Yusuf");
    await b.teks("Yusuf Ramadhan").click();
    await foto("4-pesanan-manual");
    await b.teks("Tambah Produk").click();
    await page.getByPlaceholder("Cari produk...").fill("Madu");
    await b.teks("Madu Hutan 500 ml").click();
    await b.tombol(/Ambil Sendiri/, false).click();
    await page.waitForTimeout(500);
    await foto("5-buat-pesanan", { tandai: [b.tombol("Buat Pesanan")] });
    await b.tombol("Buat Pesanan").click();
    await page.waitForURL(/pesanan\/(?!new)/);
    await page.waitForLoadState("networkidle");
    await foto("6-hasil");
  },
};
export default alur;
