import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/website/pages");
    await foto("1-halaman-baru", { tandai: [b.teks("Halaman Baru")] });
    await b.teks("Halaman Baru").click();
    await page.getByPlaceholder("Judul halaman...").waitFor();
    await page.waitForTimeout(1000);
    await page.getByPlaceholder("Judul halaman...").fill("Sejarah Forum");
    await page.locator(".ProseMirror:visible").first().fill("Forum Contoh Nusantara berdiri pada tahun 2015, berawal dari pertemuan kecil dua belas alumni.");
    await foto("2-judul-dan-isi");
    const terbit = b.tombol("Publikasikan");
    await foto("3-terbitkan", { mulai: b.teks(/^Template Halaman$/i), tandai: [terbit] });
    await terbit.click();
    await page.waitForURL(/pages\/[0-9a-f-]{36}/, { timeout: 20000 });
    await page.waitForLoadState("networkidle"); await b.sepi();
    await buka("/website/pages");
    await foto("4-daftar-halaman");
    await page.context().clearCookies();
    await bukaPublik("/sejarah-forum");
    await foto("5-di-website");
  },
};
export default alur;
