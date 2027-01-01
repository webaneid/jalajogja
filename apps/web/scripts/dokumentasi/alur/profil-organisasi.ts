import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/settings/general");
    await foto("1-nama-organisasi");
    await page.getByPlaceholder("Satu Hati, Satu Langkah").fill("Tempat anggota saling menguatkan");
    await page.getByPlaceholder(/Deskripsi singkat organisasi/).fill("Forum alumni yang ingin berusaha bersama, berbagi ilmu, dan membantu sesama.");
    await b.unggahMedia("Pilih Logo", await fotoContoh("FCN", "#0f766e", 512, 512));
    await foto("2-tagline-dan-logo", { mulai: b.isian("Tagline") });
    const simpan = b.tombol("Simpan");
    await foto("3-favicon-dan-zona-waktu", { mulai: b.teks("Favicon"), tandai: [simpan] });
    await simpan.click(); await b.sepi();
    await page.context().clearCookies();
    await bukaPublik("/post");
    await foto("4-di-website");
  },
};
export default alur;
