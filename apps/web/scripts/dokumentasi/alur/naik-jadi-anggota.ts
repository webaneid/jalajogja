import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, hp, bukaPublik, foto, kode }) {
    const b = bantu(page);
    const nomor = hp ? "81200000815" : "81200000814";
    await bukaPublik("/register");
    await b.tombol(/^Non Anggota IKPM/, false).click();
    await page.locator("#name").fill("Hamzah Fadhil");
    await page.locator("#email").fill("hamzah.fadhil@contoh.test");
    await b.nampak(page.locator("input[type=tel]")).fill(nomor);
    for (const i of [0, 1]) await page.locator("input[type=password]").nth(i).fill("rahasia-contoh-1");
    await page.locator("input[type=checkbox], button[role=checkbox]").last().click();
    await b.tombol("Daftar").click();
    await page.locator("#otp").waitFor();
    await page.locator("#otp").fill(await kode(`62${nomor}`));
    await b.tombol("Verifikasi").click();
    await page.waitForURL("**/akun**");
    await page.waitForTimeout(1200);
    const ajakan = b.nampak(page.locator("a[href$='/akun/jadi-anggota']"));
    await foto("1-ajakan", { tandai: [ajakan] });
    await ajakan.click(hp ? { position: { x: 60, y: 4 } } : {}); // di HP, separuh tombol tertutup kartu anggota
    await b.nampak(page.locator("#name")).waitFor();
    await b.nampak(page.locator("input[type=checkbox], button[role=checkbox]")).click();
    const kirim = b.nampak(page.locator("form button[type=submit]"));
    await foto("2-isi-data", { tandai: [kirim] });
    await kirim.click();
    await page.waitForTimeout(3500);
    await foto("3-hasil");
    // Tanpa gambar: pendaftar forum mendapat popup yang tidak punya "Nanti saja"
    await bukaPublik("/akun");
    const popup = page.getByRole("dialog");
    await popup.getByRole("button", { name: "Keluar dari akun" }).waitFor();
    await popup.getByRole("button", { name: "Tidak mau gabung" }).waitFor();
    if (await popup.getByRole("button", { name: "Nanti saja" }).count()) throw new Error("popup pendaftar bisa ditunda");
  },
};
export default alur;
