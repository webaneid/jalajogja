import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/pengaturan");
    await foto("1-kop-surat");
    await foto("2-kertas-dan-margin", { mulai: b.teks("Ukuran Kertas Default") });
    await foto("3-tanggal", { mulai: b.teks("Format Tanggal Surat") });
    const simpan = b.tombol(/^Simpan/, false);
    await foto("4-nomor-surat", { mulai: b.teks("Format Nomor Surat"), tandai: [simpan] });
    await simpan.click();
    await b.teks("Pengaturan berhasil disimpan.").waitFor();
  },
};
export default alur;
