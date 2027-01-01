import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto, bukaPublik }) {
    const b = bantu(page);
    await buka("/settings/display");
    const warna = b.nampak(page.locator("input[type=color] + input").first());
    await warna.fill("#1d4ed8");
    await foto("1-warna");
    await b.nampak(page.locator("button[role=combobox]").filter({ hasText: "Inter" })).click();
    await page.locator("[cmdk-item]:visible").first().waitFor();
    await page.waitForTimeout(500);
    await foto("2-pilihan-font");
    await page.keyboard.press("Escape");
    await page.getByPlaceholder(/All rights reserved/).fill("© 2027 Forum Contoh Nusantara");
    const simpan = b.tombol("Simpan");
    await foto("3-teks-bawah", { mulai: b.teks(/^Font Judul/), tandai: [simpan] });
    await simpan.click(); await b.sepi();
    await page.context().clearCookies();
    await bukaPublik("/agenda");
    await foto("4-hasilnya");
  },
};
export default alur;
