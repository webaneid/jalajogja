import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Khadijah Amalia",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/sinergi?circle=kecamatan");
    await page.waitForTimeout(800);
    await foto("1-halaman-sinergi");
    await foto("2-circle", { mulai: b.nampak(page.locator("main #circle")) });
    await bukaPublik("/akun/sinergi/papan");
    await foto("3-papan-kebutuhan");
  },
};
export default alur;
