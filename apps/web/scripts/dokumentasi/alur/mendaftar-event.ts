import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/agenda");
    await foto("1-agenda");
    await bukaPublik("/agenda/silaturahmi-nasional");
    await foto("2-detail-event");
    await b.bukaLembar();
    await b.nampak(page.locator("main button").filter({ hasText: "Tiket Anggota" })).click();
    const daftar = b.nampak(page.locator("main button").filter({ hasText: /^Daftar & Lanjut/ }));
    await foto("3-isi-data", { tandai: [daftar] });
    await daftar.click();
    await page.waitForTimeout(3500);
    await b.bukaLembar();
    await foto("4-hasil");
  },
};
export default alur;
