import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/kontak");
    await foto("1-daftar-kontak", { tandai: [b.tombol(/Tambah Kontak/, false)] });
    await b.tombol(/Tambah Kontak/, false).click();
    await page.getByPlaceholder("Nama lengkap / instansi").fill("Balai Desa Contoh");
    await page.getByPlaceholder("Direktur, Kepala Dinas, dll").fill("Kepala Desa");
    await page.getByPlaceholder("Nama instansi").fill("Pemerintah Desa Contoh");
    await page.getByPlaceholder("email@contoh.com").fill("desa@contoh.test");
    await page.getByPlaceholder("Jl. Contoh No. 1, RT 01/RW 02").fill("Jl. Contoh No. 15");
    const tambah = page.getByRole("button", { name: "Tambah Kontak" }).last();
    await foto("2-isi-kontak", { mulai: b.nampak(page.getByPlaceholder("Nama lengkap / instansi")), tandai: [tambah] });
    await tambah.click();
    await b.teks("Balai Desa Contoh").waitFor();
    await foto("3-tersimpan");
  },
};
export default alur;
