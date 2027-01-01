import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/website/pages");
    await foto("1-belum-dibuat", { tandai: [b.teks("Syarat dan Ketentuan")] });
    await b.teks("Syarat dan Ketentuan").click();
    await page.waitForURL(/pages\/[0-9a-f-]{36}|pages\/new/, { timeout: 20000 });
    await page.waitForLoadState("networkidle"); await page.waitForTimeout(1000);
    await page.locator(".ProseMirror:visible").first().fill("Dengan memakai website ini, Anda menyetujui syarat berikut. Data yang Anda isikan harus benar. Pembayaran diperiksa oleh bendahara sebelum dianggap lunas.");
    const terbit = b.tombol("Publikasikan");
    await foto("2-isi-dan-terbitkan", { tandai: [terbit] });
    await terbit.click();
    await page.waitForTimeout(2500); await b.sepi();
    await buka("/website/pages");
    await foto("3-sudah-terbit");
    await page.context().clearCookies();
    await bukaPublik("/syarat-dan-ketentuan");
    await foto("4-di-website");
  },
};
export default alur;
