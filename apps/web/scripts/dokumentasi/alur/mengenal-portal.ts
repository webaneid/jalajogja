import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { pesananProdusen, produkProdusen, rekeningProdusen, siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    const id = await siapkanProdusen(), produk = await produkProdusen(id);
    await rekeningProdusen(id);
    await pesananProdusen(id, produk, [{ nama: "Umar Hidayat", jumlah: 2, selesai: true }, { nama: "Khadijah Amalia", selesai: true }, { nama: "Rina Kartika" }, { nama: "Hadi Santoso", jumlah: 3 }]);
    await bukaPublik("/akun");
    await foto("1-dari-akun", { tandai: [b.nampak(page.locator("main a[href*='portal-produsen']"))] });
    await buka("/portal-produsen/dashboard");
    await foto("2-dashboard");
    await foto("3-perlu-tindakan", { mulai: b.teks("Perlu tindakan") });
  },
};
export default alur;
