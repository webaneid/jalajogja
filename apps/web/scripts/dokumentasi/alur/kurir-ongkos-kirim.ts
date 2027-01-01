import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/settings/addons");
    await foto("1-daftar-add-on", { mulai: b.teks(/^Pengiriman$/i) });
    await buka("/settings/addons/rajaongkir");
    await page.getByText("SiCepat", { exact: true }).click();
    await foto("2-pilih-kurir", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click(); await b.sepi();
  },
};
export default alur;
