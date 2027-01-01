import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { emailPengurus } from "../organisasi-contoh";
import { suratContoh } from "../surat-contoh";

const alur: Alur = {
  async jalan({ page, password, bukaPublik, samarkan, foto }) {
    const b = bantu(page);
    const { tautanTtd, tautanSedia } = await suratContoh();

    // Pengurus menandatangani surat
    await bukaPublik(`/sign/${tautanTtd}`);
    await b.nampak(page.locator("input[type=email]")).fill(emailPengurus("owner"));
    await b.nampak(page.locator("input[type=password]")).fill(password);
    await foto("1-masuk", { tandai: [b.tombol(/Masuk & Lanjutkan/, false)] });
    await b.tombol(/Masuk & Lanjutkan/, false).click();
    const ttd = b.tombol(/Tanda Tangan Sekarang/, false);
    await ttd.waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    await foto("2-baca-surat");
    await foto("3-tanda-tangan", { tandai: [ttd] });
    await ttd.click();
    await b.teks("Tanda tangan berhasil tersimpan.").waitFor({ timeout: 20000 });
    await samarkan(page.locator("a[href*='/verify/']"), "https://jalakarta.com/forum-contoh/verify/...");
    await foto("4-tersimpan", { mulai: b.teks("Tanda tangan berhasil tersimpan.") });

    // Penerima menjawab pernyataan kesediaan
    await page.context().clearCookies();
    await bukaPublik(`/kesediaan/${tautanSedia}`);
    await b.nampak(page.locator("#hp")).fill("000012");
    await foto("5-enam-angka", { tandai: [b.tombol("Lanjut")] });
    await b.tombol("Lanjut").click();
    const kirim = b.tombol("Kirim jawaban");
    await kirim.waitFor({ timeout: 20000 });
    await foto("6-baca-pernyataan");
    await b.nampak(page.locator("label").filter({ hasText: /^\s*Bersedia/ })).click();
    const kanvas = b.nampak(page.locator("canvas"));
    await kanvas.scrollIntoViewIfNeeded();
    const k = (await kanvas.boundingBox())!;
    await page.mouse.move(k.x + k.width * 0.3, k.y + k.height * 0.6);
    await page.mouse.down();
    for (let i = 0; i <= 30; i++) await page.mouse.move(k.x + k.width * (0.3 + i * 0.013), k.y + k.height * (0.55 + 0.25 * Math.sin(i / 2)));
    await page.mouse.up();
    await foto("7-tanda-tangan-penerima", { tandai: [kirim] });
    await kirim.click();
    await b.teks(/Anda sudah menjawab/).waitFor({ timeout: 20000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await foto("8-terkirim");
  },
};
export default alur;
