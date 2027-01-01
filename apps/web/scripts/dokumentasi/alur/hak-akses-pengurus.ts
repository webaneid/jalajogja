import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/pengaturan/role");
    await foto("1-role-bawaan", { tandai: [b.baris("Sekretaris").getByRole("button")] });
  },
};
export default alur;
