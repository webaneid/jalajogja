import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/campaign");
    await foto("1-daftar-donasi");
    await bukaPublik("/campaign/beasiswa-santri");
    await b.bukaLembar();
    await b.nampak(page.locator("main button").filter({ hasText: /^Rp 50.000$/ })).click();
    const hp1 = b.nampak(page.locator("main input[type=tel]"));
    await hp1.fill("81200000830");
    await page.waitForTimeout(1200);
    await b.nampak(page.locator("main input[placeholder*=ama]")).fill("Rina Kartika").catch(() => console.log("nama: tidak ada"));
    const donasi = b.nampak(page.locator("main button").filter({ hasText: /^Donasi Rp/ }));
    await foto("2-pilih-nominal", { tandai: [donasi] });
    await donasi.click();
    await page.waitForTimeout(3000);
    const tanpa = b.nampak(page.locator("button, a").filter({ hasText: /Lanjut Tanpa Akun/ }));
    await foto("3-lanjut", { tandai: [tanpa] });
    await tanpa.click();
    await page.waitForTimeout(3000);
    await foto("4-checkout");
  },
};
export default alur;
