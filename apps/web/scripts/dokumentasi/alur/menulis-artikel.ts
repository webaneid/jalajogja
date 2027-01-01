import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/posts");
    await foto("1-post-baru", { tandai: [b.teks("Post Baru")] });
    await b.teks("Post Baru").click();
    await page.getByPlaceholder("Judul post...").waitFor();
    await page.waitForTimeout(1000);
    await page.getByPlaceholder("Judul post...").fill("Forum membuka kelas usaha angkatan kedua");
    await page.getByPlaceholder("Ringkasan singkat (opsional)...").fill("Pendaftaran dibuka untuk 40 anggota.");
    await page.locator(".ProseMirror:visible").first().fill("Kelas angkatan kedua dimulai bulan depan. Pesertanya belajar menghitung modal, menentukan harga jual, dan mencatat keuangan usaha.");
    await foto("2-judul-dan-isi");
    await b.unggahMedia("Pilih Gambar Featured", await fotoContoh("Kelas Usaha", "#1d4ed8", 1200, 675));
    await b.sepi();
    await foto("3-gambar-utama", { mulai: b.teks(/^Featured Image$/i) });
    await b.pilih("Pilih kategori", "Kegiatan");
    const tag = page.getByPlaceholder(/Ketik tag/).first();
    await tag.fill("kelas usaha"); await tag.press("Enter");
    await b.teks("kelas usaha").waitFor();
    const terbit = b.tombol("Publikasikan");
    await foto("4-kategori-dan-terbit", { mulai: b.teks(/^Kategori$/i), tandai: [terbit] });
    await terbit.click();
    await page.waitForURL(/posts\/[0-9a-f-]{36}/, { timeout: 20000 });
    await page.waitForLoadState("networkidle"); await b.sepi();
    await buka("/website/posts");
    await foto("5-daftar-artikel");
    await page.context().clearCookies();
    await bukaPublik("/post/forum-membuka-kelas-usaha-angkatan-kedua");
    await foto("6-di-website");
  },
};
export default alur;
