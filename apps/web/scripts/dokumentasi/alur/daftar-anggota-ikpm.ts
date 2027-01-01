import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, hp, bukaPublik, foto, kode }) {
    const b = bantu(page);
    const nomor = hp ? "81200000811" : "81200000810";
    await bukaPublik("/register");
    await foto("1-pilih-jenis", { tandai: [b.tombol(/^Anggota IKPM Gontor/, false)] });
    await b.tombol(/^Anggota IKPM Gontor/, false).click();
    await page.locator("#name").fill("Salman Alfarisi");
    await page.locator("#email").fill("salman.alfarisi@contoh.test");
    await b.nampak(page.locator("input[type=tel]")).fill(nomor);
    for (const i of [0, 1]) await page.locator("input[type=password]").nth(i).fill("rahasia-contoh-1");
    await page.locator("input[type=checkbox], button[role=checkbox]").last().click();
    await foto("2-isi-data", { tandai: [b.tombol("Daftar")] });
    await b.tombol("Daftar").click();
    await page.locator("#otp").waitFor();
    await page.locator("#otp").fill("123456");
    await foto("3-kode-whatsapp", { tandai: [b.tombol("Verifikasi")] });
    await page.locator("#otp").fill(await kode(`62${nomor}`));
    await b.tombol("Verifikasi").click();
    await page.waitForURL("**/akun/lengkapi**");
    await page.waitForTimeout(1500);
    await foto("4-akun-jadi");
  },
};
export default alur;
