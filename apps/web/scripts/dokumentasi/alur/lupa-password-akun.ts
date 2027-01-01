import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, hp, bukaPublik, foto, kode, pesan }) {
    const b = bantu(page);
    await bukaPublik("/login");
    await foto("1-lupa-password", { tandai: [b.tautan("Lupa password?")] });
    await b.tautan("Lupa password?").click();
    await page.getByRole("heading", { name: "Lupa Password" }).waitFor();
    await page.locator("input[type=email]").fill("umar.hidayat@contoh.test");
    await foto("2-lewat-email", { tandai: [b.tombol("Kirim Tautan Reset")] });
    await b.tombol("Kirim Tautan Reset").click();
    await page.waitForTimeout(2500);
    await foto("3-tautan-terkirim");
    const surat = await pesan("umar.hidayat@contoh.test");
    const tautan = /href="([^"]+)"/.exec(surat)![1]!.replaceAll("&amp;", "&");
    await page.goto(tautan, { waitUntil: "load" });
    await page.waitForTimeout(800);
    for (const i of [0, 1]) await page.locator("input[type=password]").nth(i).fill("password-baru-1");
    await foto("4-password-baru", { tandai: [page.locator("form").getByRole("button").last()] });
    await page.locator("form").getByRole("button").last().click();
    await page.waitForTimeout(2000);
    await bukaPublik("/forgot-password");
    await b.tombol("Lewat WhatsApp").click();
    await b.nampak(page.locator("input[type=tel]")).fill("81200000012");
    await foto("5-lewat-whatsapp", { tandai: [page.locator("form").getByRole("button").last()] });
    await page.locator("form").getByRole("button").last().click();
    await page.locator("#otp").waitFor();
    await page.locator("#otp").fill(await kode("6281200000012"));
    await page.locator("form").getByRole("button").last().click();
    await page.waitForTimeout(2000);
  },
};
export default alur;
