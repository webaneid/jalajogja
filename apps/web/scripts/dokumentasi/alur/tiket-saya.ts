import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/agenda/kelas-usaha-daring");
    await b.nampak(page.locator("main button").filter({ hasText: /^Daftar/ })).click();
    await page.waitForTimeout(3000);
    await bukaPublik("/akun/event");
    await page.waitForTimeout(800);
    await foto("1-riwayat-event");
    await b.nampak(page.locator("main button").filter({ hasText: /Tiket/ })).click();
    await page.waitForTimeout(1500);
    await foto("2-tiket");
  },
};
export default alur;
