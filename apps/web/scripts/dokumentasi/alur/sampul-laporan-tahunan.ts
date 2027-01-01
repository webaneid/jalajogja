import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { laporan } = await isiKerja();
    await buka(`/laporan/${laporan}?tab=sampul`);
    await page.waitForTimeout(1200);
    const mulai = b.nampak(page.getByRole("navigation").filter({ hasText: "Evaluasi Program" }));
    await foto("1-pilih-desain", { mulai });
    await page.locator("button[aria-pressed]").nth(1).click();
    await page.getByLabel("Slogan atau tema (boleh kosong)").fill("Bersama Menguatkan Anggota");
    await page.waitForTimeout(500);
    await foto("2-teks-sampul", { mulai: b.teks(/^Foto sampul$/), tandai: [b.tombol("Simpan Sampul")] });
    await b.tombol("Simpan Sampul").click();
    await b.teks("Sampul tersimpan").waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("3-lihat-pdf", { tandai: [b.tautan("Lihat PDF")] });
  },
};
export default alur;
