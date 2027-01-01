import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/event/acara");
    await foto("1-event-baru", { tandai: [b.teks("Event Baru")] });
    await b.teks("Event Baru").click();
    await page.getByPlaceholder("Misal: Halal Bihalal IKPM 2025").fill("Pelatihan Wirausaha Alumni");
    await foto("2-judul", hp ? {} : { tandai: [b.tombol("Simpan Draft")] });
    const besok = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("sv-SE");
    await page.locator("#startsAt").fill(`${besok(30)}T08:00`);
    await page.locator("#endsAt").fill(`${besok(30)}T15:00`);
    await page.getByPlaceholder("Misal: Aula Masjid Besar, Balai Desa").fill("Gedung Serbaguna Contoh");
    await page.getByPlaceholder("Jl. Kaliurang No. 10, Sleman, Yogyakarta").fill("Jl. Contoh No. 5, Ponorogo");
    await page.getByPlaceholder("Misal: Departemen Sosial IKPM Yogyakarta").fill("Divisi Usaha");
    await foto("3-waktu-dan-tempat", { mulai: b.teks("Detail Event") });
    await page.locator(".ProseMirror:visible").first().fill("Belajar menghitung modal dan harga jual bersama anggota yang sudah berusaha.");
    await foto("4-pengaturan-tampilan", { mulai: b.teks("Pengaturan Tampilan") });
    await b.teks("Tambah Tiket").click();
    await page.getByPlaceholder("Tiket Umum").fill("Tiket Peserta");
    await b.tombol("Berbayar").click();
    await page.getByPlaceholder("Masukkan harga").fill("75000");
    await page.getByPlaceholder("∞").fill("60");
    await page.getByPlaceholder("Opsional", { exact: true }).fill("Modul dan makan siang");
    await foto("5-tiket", { mulai: b.teks(/Tiket \(1\)/) });
    await b.unggahMedia("Pilih gambar cover", await fotoContoh("Pelatihan Wirausaha", "#7c2d12", 1200, 675));
    await foto("6-publikasikan", { mulai: b.nampak(page.getByPlaceholder("Misal: Halal Bihalal IKPM 2025")), tandai: [b.tombol("Publikasikan")] });
    await b.tombol("Publikasikan").click();
    await page.waitForURL(/acara\/[0-9a-f-]{36}\/edit/);
    await page.context().clearCookies();
    await bukaPublik("/agenda/pelatihan-wirausaha-alumni");
    await foto("7-di-website");
  },
};
export default alur;
