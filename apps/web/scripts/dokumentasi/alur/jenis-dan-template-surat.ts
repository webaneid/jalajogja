import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/template");
    await foto("1-halaman", { tandai: [b.tombol(/Tambah Jenis Surat/, false)] });
    await b.tombol(/Tambah Jenis Surat/, false).click();
    await page.getByPlaceholder("mis. Surat Keputusan").fill("Surat Permohonan");
    await page.getByPlaceholder("mis. SK").fill("PRM");
    await foto("2-isi-jenis", { mulai: b.nampak(page.getByPlaceholder("mis. Surat Keputusan")), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.teks("Surat Permohonan").waitFor();
    await buka("/letters/template/new");
    await page.getByPlaceholder("mis. Surat Undangan Rapat").fill("Permohonan Tempat");
    await page.getByPlaceholder("Perihal default yang akan diisi otomatis").fill("Permohonan Peminjaman Tempat");
    await foto("3-template-baru");
    const isi = b.nampak(page.locator("[contenteditable=true]"));
    await isi.click();
    await page.keyboard.type("Dengan hormat, kami bermaksud meminjam aula untuk kegiatan anggota.");
    await foto("4-isi-template", { mulai: b.teks(/Isi Surat \(opsional\)/) });
    await foto("5-simpan", { tandai: [b.tombol("Buat Template")] });
    await b.tombol(/^(Simpan|Buat) /, false).click();
    await page.waitForURL(/letters\/template$/);
    await b.teks("Permohonan Tempat").waitFor();
    await foto("6-tersimpan", { mulai: b.teks("Template Surat") });
  },
};
export default alur;
