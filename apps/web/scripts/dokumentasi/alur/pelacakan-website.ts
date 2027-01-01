import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/website/pengaturan/pelacakan");
    await foto("1-kolom-kode");
    await page.getByPlaceholder("G-XXXXXXXXXX").fill("G-CONTOH1234");
    await foto("2-isi-kode", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click(); await b.sepi();
    await foto("3-alamat-sitemap", { mulai: b.teks(/URL Sitemap/), tandai: [b.tombol("Salin")] });
  },
};
export default alur;
