import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/pengaturan/seo");
    await foto("1-kesehatan-seo");
    await b.unggahMedia("Pilih gambar", await fotoContoh("Forum Contoh", "#0f766e", 1200, 630)); await b.sepi();
    await foto("2-gambar-bagikan", { mulai: b.teks("Pengaturan umum"), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click(); await b.sepi();
    await page.getByRole("tab", { name: "Judul per halaman" }).click();
    await page.waitForTimeout(500);
    await foto("3-judul-per-halaman", { mulai: b.teks("Arsip Postingan") });
    await b.teks("Arsip Postingan").locator("xpath=ancestor::*[.//button][1]").getByRole("button").first().click();
    const d = page.getByRole("dialog");
    await d.getByPlaceholder("Kosongkan untuk pakai judul bawaan").fill("Kabar dan artikel Forum Contoh Nusantara");
    await d.getByPlaceholder("Deskripsi singkat untuk hasil pencarian").fill("Berita kegiatan, kelas usaha, dan cerita anggota.");
    await foto("4-ubah-judul", { tandai: [d.getByRole("button", { name: /^Simpan/ })] });
    await d.getByRole("button", { name: /^Simpan/ }).click();
    await d.waitFor({ state: "hidden" });
  },
};
export default alur;
