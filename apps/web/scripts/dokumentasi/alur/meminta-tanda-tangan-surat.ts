import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { emailPengurus } from "../organisasi-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, password, buka, foto }) {
    const b = bantu(page);
    const { surat } = await isiKerja();
    await buka(`/letters/keluar/${surat[0]}`);
    const kotak = b.nampak(page.locator("input[value*='/sign/']"));
    const tautan = await kotak.inputValue();
    const samar = () => kotak.evaluate((el) => { (el as HTMLInputElement).value = "https://jalakarta.com/forum-contoh/sign/..."; });
    await samar();
    await foto("1-salin-tautan", { mulai: b.teks(/Status Penandatangan/i), tandai: [b.tombol("Salin")] });

    // Ketua Umum menandatangani di perangkat lain
    const lain = await page.context().browser()!.newContext({ locale: "id-ID" });
    const hal = await lain.newPage();
    await hal.goto(tautan);
    await hal.locator("input[type=email]").fill(emailPengurus("owner"));
    await hal.locator("input[type=password]").fill(password);
    await hal.getByRole("button", { name: /Masuk & Lanjutkan/ }).click();
    await hal.getByRole("button", { name: /Tanda Tangan Sekarang/ }).click({ timeout: 20000 });
    await hal.getByText("Tanda tangan berhasil tersimpan.").waitFor({ timeout: 20000 });
    await lain.close();

    await buka(`/letters/keluar/${surat[0]}`);
    await page.evaluate(() => document.querySelectorAll("img").forEach((g) => { if (g.src.startsWith("data:")) g.style.filter = "blur(5px)"; }));
    await foto("2-sudah-ditandatangani", { mulai: b.teks("Penandatangan") });
    await b.tautan("Edit").click();
    await page.waitForURL(/edit$/);
    await page.waitForLoadState("networkidle");
    await foto("3-tandai-terkirim", { tandai: [b.tombol("Kirim Surat")] });
    await b.tombol("Kirim Surat").click();
    await b.teks(/^Terkirim$/).waitFor();
    await foto("4-terkirim");
  },
};
export default alur;
