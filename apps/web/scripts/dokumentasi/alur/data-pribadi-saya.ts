import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Khadijah Amalia",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/anggota");
    await b.nampak(page.locator("main").getByText("Khadijah Amalia")).click();
    await page.waitForTimeout(1500);
    await foto("1-dilihat-orang-lain");
    await page.goto("http://localhost:6230/privasi"); await page.waitForLoadState("networkidle");
    await foto("2-hak-anda", { mulai: b.teks(/^9\. Hak Anda/) });
  },
};
export default alur;
