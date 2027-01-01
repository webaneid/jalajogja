import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/accounts");
    await foto("1-tambah-akun", { tandai: [b.teks("Tambah Akun")] });
    await buka("/accounts/new");
    await page.getByPlaceholder("Nama lengkap").fill("Rina Kartika");
    await page.getByPlaceholder("contoh@email.com").fill("rina.kartika@contoh.test");
    await page.locator("input[type=tel]:visible").first().fill("81200000777");
    await foto("2-isi-data-akun");
    const simpan = b.tombol("Simpan Akun");
    await foto("3-simpan", { mulai: b.teks(/^Akses Login/i), tandai: [simpan] });
    await simpan.click();
    await page.waitForURL(/accounts\/(?!new)|accounts$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle"); await b.sepi();
    await foto("4-halaman-akun");
    await buka("/accounts");
    await foto("5-daftar-akun");
  },
};
export default alur;
