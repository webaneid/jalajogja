import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/campaign/qurban-bersama");
    await b.bukaLembar();
    await b.nampak(page.locator("main button").filter({ hasText: "Sapi" })).click();
    await page.waitForTimeout(500);
    await b.nampak(page.getByPlaceholder("Nama yang diniatkan qurban")).fill("Bapak Kartono");
    await b.nampak(page.locator("main input[type=tel]")).fill("81200000830");
    await page.waitForTimeout(1200);
    await b.nampak(page.getByPlaceholder("Nama lengkap")).fill("Rina Kartika");
    const tambah = b.tombol("Tambah ke Keranjang");
    await foto("1-pilih-hewan", { tandai: [tambah] });
    await tambah.click();
    await page.waitForTimeout(2500);
    await bukaPublik("/keranjang");
    await foto("2-keranjang");
  },
};
export default alur;
