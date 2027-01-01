import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/donasi/campaign");
    await foto("1-campaign-baru", { tandai: [b.nampak(page.getByText("Campaign Baru"))] });
    await b.teks("Campaign Baru").click();
    await page.locator("#title").fill("Renovasi Asrama Santri");
    await page.locator(".ProseMirror:visible").first().fill("Membantu perbaikan atap dan lantai asrama untuk 80 santri.");
    await foto("2-judul-dan-deskripsi");
    const cover = await fotoContoh("Renovasi Asrama", "#0e7490", 1200, 675);
    await b.unggahMedia("Pilih gambar cover", cover, () => foto("3-pilih-gambar"));
    await page.getByPlaceholder("0", { exact: true }).locator("visible=true").first().fill("75000000");
    await foto("4-target", { mulai: b.teks("Gambar Cover") });
    await page.locator("select:visible").first().selectOption({ label: "Aktif" });
    await foto("5-aktifkan-dan-simpan", { mulai: b.nampak(page.locator("#title")), tandai: [b.nampak(page.locator("select")), b.tombol("Buat Campaign")] });
    await b.tombol("Buat Campaign").click();
    await page.waitForURL(/campaign\/[0-9a-f-]{36}\/edit/);
    await buka("/donasi/campaign");
    await b.tautan("Qurban Bersama").click();
    await page.waitForURL(/campaign\/[0-9a-f-]{36}/);
    await page.goto(page.url().replace(/(\/edit)?$/, "/edit"));
    await b.teks("Konfigurasi Hewan Qurban").waitFor();
    await foto("6-hewan-qurban", { mulai: b.teks("Konfigurasi Hewan Qurban") });
    await buka("/donasi/pengaturan");
    await foto("7-pengaturan", hp ? { mulai: b.teks("Rekomendasi Nominal") } : {});
    await page.context().clearCookies();
    await bukaPublik("/campaign/renovasi-asrama-santri");
    await foto("8-di-website");
  },
};
export default alur;
