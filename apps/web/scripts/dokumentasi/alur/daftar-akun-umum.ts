import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, hp, bukaPublik, foto, kode }) {
    const b = bantu(page);
    const nomor = hp ? "81200000813" : "81200000812";
    await bukaPublik("/register");
    await foto("1-pilih-jenis", { tandai: [b.tombol(/^Non Anggota IKPM/, false)] });
    await b.tombol(/^Non Anggota IKPM/, false).click();
    await page.locator("#name").fill("Rina Kartika");
    await page.locator("#email").fill("rina.kartika@contoh.test");
    await b.nampak(page.locator("input[type=tel]")).fill(nomor);
    for (const i of [0, 1]) await page.locator("input[type=password]").nth(i).fill("rahasia-contoh-1");
    await page.locator("input[type=checkbox], button[role=checkbox]").last().click();
    await foto("2-isi-data", { tandai: [b.tombol("Daftar")] });
    await b.tombol("Daftar").click();
    await page.locator("#otp").waitFor();
    await page.locator("#otp").fill(await kode(`62${nomor}`));
    await b.tombol("Verifikasi").click();
    await page.waitForURL("**/akun**");
    await page.waitForTimeout(1200);
    await foto("3-akun-jadi");
  },
};
export default alur;
