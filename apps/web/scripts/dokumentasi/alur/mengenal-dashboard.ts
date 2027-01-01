import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await buka("/dashboard");
    await foto("1-ringkasan", { tandai: [hp ? page.getByLabel("Buka menu") : page.locator("aside nav, nav").first()] });
    if (hp) await page.getByLabel("Buka menu").click();
    await foto("2-menu", { tandai: [b.tautan("Anggota")] });
    if (hp) await page.getByLabel("Tutup menu").click();
    await foto("3-perlu-tindakan", { mulai: page.getByText("Perlu Tindakan").last() });
    await foto("4-aksi-cepat", { mulai: page.getByText("Aksi Cepat"), tandai: [b.nampak(page.getByText("Aksi Cepat").locator("xpath=ancestor::*[.//a][1]"))] });
    await buka("/dashboard");
    await page.locator("header button").last().click();
    await b.tombol("Keluar").waitFor();
    await foto("5-keluar", { tandai: [b.tombol("Keluar")] });
  },
};
export default alur;
