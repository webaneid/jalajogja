import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/settings/notifications");
    await foto("1-pilih-kanal");
    const saklar = b.nampak(page.getByRole("switch"));
    await foto("2-email-per-kejadian", { mulai: b.teks("Email per kejadian") });
    const simpan = b.tombol(/^Simpan/, false);
    await foto("3-simpan", { mulai: b.teks(/^Surat$/i), tandai: [simpan] });
    await saklar.waitFor();
    await simpan.click(); await b.sepi();
  },
};
export default alur;
