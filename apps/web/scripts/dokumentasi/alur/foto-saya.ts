import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun");
    await page.waitForTimeout(600);
    await foto("1-menu", { tandai: [b.nampak(page.locator("main a[href$='/akun/media']"))] });
    await bukaPublik("/akun/media");
    await page.locator("main div:visible > input[type=file]").setInputFiles([await fotoContoh("Kegiatan Santri", "#0f766e", 1200, 900), await fotoContoh("Gedung Baru", "#b45309", 1200, 900)]);
    await page.locator("main img[alt$='.png']:visible").nth(1).waitFor({ timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.getByText(/terupload|berhasil/i).first().waitFor({ state: "hidden", timeout: 6000 }).catch(() => {});
    if (!hp) await page.locator("main img[alt$='.png']:visible").first().hover({ force: true });
    await foto("2-foto-tersimpan");
  },
};
export default alur;
