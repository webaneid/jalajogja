import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page), judul = (t: string) => b.nampak(page.getByRole("heading", { name: t, exact: true }));
    await buka("/toko/kategori");
    await foto("1-kategori");
    await buka("/toko/pengaturan");
    await foto("2-mitra-dan-produsen");
    await foto("3-informasi-toko", { mulai: judul("Informasi Toko") });
    await foto("4-batal-otomatis", { mulai: judul("Auto-cancel Pesanan Belum Dibayar"), tandai: [b.tombol("Simpan Pengaturan")] });
    await foto("5-logo-kurir-dan-syarat", { mulai: judul("Logo Kurir") });
  },
};
export default alur;
