import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/settings/email");
    await foto("1-penyedia-email");
    await b.pilih("Pilih penyedia email", "Gmail");
    await page.locator("#smtpUser").fill("sekretariat@contoh.test");
    await page.locator("#smtpPass").fill("rahasia-rekaan-16");
    await page.locator("#fromName").fill("Forum Contoh Nusantara");
    await page.locator("#fromEmail").fill("sekretariat@contoh.test");
    await foto("2-gmail");
    await foto("3-simpan-dan-uji", { mulai: b.teks("Server SMTP"), tandai: [b.tombol("Simpan"), b.tombol("Kirim Test Email")] });
    await b.tombol("Simpan").click();
    await b.teks("Konfigurasi SMTP disimpan.").waitFor(); await b.sepi();
    await b.pilih("Gmail", "Resend");
    await page.waitForTimeout(500);
    await foto("4-resend", { mulai: b.teks("Pilih penyedia") });
  },
};
export default alur;
