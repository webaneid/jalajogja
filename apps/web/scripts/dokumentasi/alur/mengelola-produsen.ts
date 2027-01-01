import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { ajukanProdusen } from "../produsen-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page), id = await ajukanProdusen();
    await buka("/toko/produsen/pengajuan");
    await foto("1-daftar-pengajuan");
    await buka(`/toko/produsen/pengajuan/${id}`);
    await foto("2-baca-pengajuan");
    await b.tombol("Setujui…").click();
    await foto("3-setujui", { mulai: b.teks("Keputusan"), tandai: [b.tombol("Ya, Setujui")] });
    await b.tombol("Ya, Setujui").click();
    await page.getByRole("button", { name: /Ya, Setujui|Memproses/ }).waitFor({ state: "hidden" });
    await buka("/toko/produsen");
    await foto("4-daftar-produsen");
    await b.tombol("Tambah Produsen").click();
    await page.getByRole("tab", { name: "Custom" }).click();
    await page.waitForTimeout(400);
    await foto("5-tambah-sendiri");
  },
};
export default alur;
