import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/members/pengaturan");
    await page.locator("textarea").first().fill("Forum Contoh Nusantara terbuka untuk alumni Gontor.\n\nPendaftaran gratis. Pengurus memeriksa data dalam 3 hari kerja.");
    await foto("1-pengaturan", { tandai: [page.getByRole("link", { name: "Pengaturan" }).locator("visible=true").last()] });
    const setuju = page.locator("label").filter({ hasText: "Pendaftar baru perlu persetujuan" });
    const nomor = page.locator("label").filter({ hasText: "Aktifkan Nomor Anggota Forum" });
    await foto("2-persetujuan-nomor", { mulai: setuju, tandai: [setuju, nomor] });
    await foto("3-format-nomor", { mulai: page.getByText("Format nomor"), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.getByText("Pengaturan keanggotaan disimpan.").waitFor();
    await buka("/members/pengaturan");
    await page.locator("#wa-group-url").fill("https://chat.whatsapp.com/ContohTautanGrup12345");
    const grup = page.locator("form").filter({ hasText: "Tautan grup WhatsApp" });
    await foto("4-grup-whatsapp", { mulai: grup, tandai: [grup.getByRole("button", { name: "Simpan" })] });
    await grup.getByRole("button", { name: "Simpan" }).click();
    await page.getByText("Tautan grup WhatsApp disimpan.").waitFor();
    await buka("/members/pengaturan/direktori");
    await foto("5-direktori");
    console.log("DIREKTORI:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-700));
  },
};
export default alur;
