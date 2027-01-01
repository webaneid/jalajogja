import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { program } = await isiKerja();
    await buka("/program-kerja/evaluasi");
    await foto("1-ringkasan");
    await buka(`/program-kerja/${program[0]}`);
    const judul = b.nampak(page.getByRole("heading", { name: "Catatan Evaluasi Rapat" }));
    await b.nampak(page.locator("input[type=date]")).fill("2026-12-30");
    await page.getByLabel("Catatan evaluasi").fill("Kelas kedua belum dilaporkan. Peserta meminta kelas lanjutan.");
    await page.getByLabel("Tindak lanjut").fill("Divisi Usaha melengkapi laporan paling lambat 15 Januari.");
    await foto("2-catatan-rapat", { mulai: judul, tandai: [b.tombol("Tambah catatan")] });
    await b.tombol("Tambah catatan").click();
    await b.teks(/^Rapat 30/).waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("3-tersimpan", { mulai: judul });
    await foto("4-tunda-atau-batalkan", { mulai: b.nampak(page.getByRole("heading", { name: "Tunda atau Batalkan" })) });
  },
};
export default alur;
