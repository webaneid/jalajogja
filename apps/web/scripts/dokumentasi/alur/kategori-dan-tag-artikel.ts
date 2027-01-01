import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/categories");
    await page.getByPlaceholder("Nama kategori baru...").fill("Pengalaman Anggota");
    await foto("1-kategori-baru", { tandai: [b.tombol("Tambah")] });
    await b.tombol("Tambah").click();
    await b.teks("Pengalaman Anggota").waitFor(); await b.sepi();
    await foto("2-tersimpan");
    await page.getByRole("tab", { name: /Tag/ }).or(page.getByRole("button", { name: /^Tag/ })).first().click();
    await page.waitForTimeout(500);
    await foto("3-tag");
  },
};
export default alur;
