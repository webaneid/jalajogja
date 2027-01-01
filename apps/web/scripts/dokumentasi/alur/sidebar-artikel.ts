import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/pengaturan/sidebar");
    await foto("1-tambah-section", { tandai: [b.tombol("Tambah Section")] });
    await b.tombol("Tambah Section").click();
    const judul = page.getByPlaceholder("Contoh: Artikel Populer");
    if (!(await judul.count())) await b.nampak(page.locator("main button").filter({ has: page.locator("svg.lucide-chevron-down, svg.lucide-pencil") })).click();
    await judul.fill("Artikel Terbaru");
    await foto("2-isi-section", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click(); await b.sepi();
    await page.context().clearCookies();
    if (!hp) { await bukaPublik("/post"); await foto("3-hasilnya"); }
  },
};
export default alur;
