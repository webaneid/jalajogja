import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKeranjang } from "./berbelanja";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await isiKeranjang(page, bukaPublik);
    await b.nampak(page.getByPlaceholder("Kode voucher")).fill("HEMAT10");
    await foto("1-isi-kode", { tandai: [b.tombol("Terapkan")] });
    await b.tombol("Terapkan").click();
    await page.waitForTimeout(1500);
    await foto("2-terpakai", { mulai: b.teks("Punya Kode Voucher?") });
  },
};
export default alur;
