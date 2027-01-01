import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/agenda");
    await page.waitForTimeout(600);
    const lonceng = b.nampak(page.locator("button, a").filter({ has: page.locator("svg.lucide-bell") }));
    await foto("1-lonceng", { tandai: [lonceng] });
    await lonceng.click();
    await page.waitForTimeout(1000);
    await foto("2-daftar");
    await bukaPublik("/pengumuman");
    await foto("3-semua-pengumuman");
  },
};
export default alur;
