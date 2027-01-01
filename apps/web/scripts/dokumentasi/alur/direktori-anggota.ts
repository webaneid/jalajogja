import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/anggota");
    await foto("1-anggota");
    const kartu = b.nampak(page.locator("main").getByText("Khadijah Amalia"));
    await kartu.click();
    await page.waitForTimeout(1500);
    await foto("2-detail-anggota");
    await bukaPublik("/usaha");
    await foto("3-usaha");
    await b.nampak(page.locator("main").getByText("Dapur Aisyah")).click();
    await page.waitForTimeout(1500);
    await foto("4-detail-usaha", { mulai: b.teks("Profil & Deskripsi Usaha") });
    await bukaPublik("/profesional");
    await foto("5-profesional");
    await bukaPublik("/pesantren");
    await foto("6-pesantren");
    await bukaPublik("/statistik");
    await page.waitForTimeout(1500);
  },
};
export default alur;
