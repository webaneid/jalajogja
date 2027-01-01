import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/periode");
    await foto("1-periode", { tandai: [b.tautan("Periode Baru")] });
    await buka("/settings/users");
    await foto("2-pengguna-aktif", { mulai: b.teks(/Pengguna Aktif/) });
  },
};
export default alur;
