import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  async jalan({ page, hp, password, bukaPublik, foto, kode }) {
    const b = bantu(page);
    await bukaPublik("/agenda");
    if (!hp) await foto("1-tombol-masuk", { tandai: [b.tautan(/^Masuk$/)] });
    else await foto("1-tombol-masuk");
    await bukaPublik("/login");
    await page.locator("#email").fill("umar.hidayat@contoh.test");
    await page.locator("#password").fill("rahasia-contoh");
    await foto("2-email-password", { tandai: [page.locator("form").getByRole("button", { name: "Masuk", exact: true })] });
    await b.tombol(/WhatsApp OTP/, false).click();
    await b.nampak(page.locator("input[type=tel]")).fill("81200000012");
    await foto("3-nomor-whatsapp", { tandai: [page.locator("form").getByRole("button").last()] });
    await page.locator("form").getByRole("button").last().click();
    await page.locator("#otp").waitFor();
    await page.locator("#otp").fill("123456");
    await foto("4-kode", { tandai: [page.locator("form").getByRole("button").last()] });
    await page.locator("#otp").fill(await kode("6281200000012"));
    await page.locator("form").getByRole("button").last().click();
    await page.waitForResponse((r) => r.url().endsWith("/login-via-otp") && r.ok());
    await page.waitForTimeout(1500);
    // Server lokal memakai http: cookie aman dari jalur kode perlu disalin ke nama biasa
    const c = (await page.context().cookies()).find((x) => x.name === "__Secure-better-auth.session_token");
    await page.context().addCookies([{ name: "better-auth.session_token", value: c!.value, domain: "localhost", path: "/" }]);
    await bukaPublik("/akun");
    await page.waitForTimeout(1200);
    await foto("5-halaman-akun");
    if (!hp) {
      await b.nampak(page.locator("header button[aria-haspopup=menu], header button").last()).click();
      await page.waitForTimeout(400);
    }
    await foto("6-keluar", hp ? {} : { tandai: [b.tombol("Keluar", false)] });
  },
};
export default alur;
