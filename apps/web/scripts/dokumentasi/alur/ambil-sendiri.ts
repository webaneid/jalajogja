import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKeranjang } from "./berbelanja";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await isiKeranjang(page, bukaPublik);
    await b.nampak(page.locator("main button").filter({ hasText: /Lanjut/ })).click();
    await page.waitForTimeout(1200);
    const ambil = b.nampak(page.locator("main button, main label").filter({ hasText: /Ambil Sendiri/ }));
    await ambil.click();
    await page.waitForTimeout(600);
    await foto("1-ambil-sendiri", { tandai: [ambil] });
    await b.nampak(page.locator("main button").filter({ hasText: /Lanjut/ })).click();
    await page.waitForTimeout(1000);
    await foto("2-ringkasan");
  },
};
export default alur;
