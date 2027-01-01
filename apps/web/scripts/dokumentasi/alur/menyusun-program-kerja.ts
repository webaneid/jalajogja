import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/program-kerja");
    await foto("1-tambah-program", { tandai: [b.tautan("Tambah Program")] });
    await b.tautan("Tambah Program").click();
    await page.waitForURL(/program-kerja\/baru/);
    await page.waitForLoadState("networkidle");
    await b.isian("Nama program").fill("Pelatihan Menulis Berita");
    await b.pilih("Pilih program...", "Pembinaan");
    await b.pilih("Satu periode", "Tahunan 2027");
    await foto("2-identitas");
    await b.isian("Tujuan").fill("Menambah anggota yang bisa menulis berita kegiatan.");
    await b.isian("Sasaran / peserta").fill("Anggota Divisi Media dan peminat");
    await b.isian("Target terukur").fill("Hadir minimal 15 anggota dan terbit 10 berita.");
    await foto("3-tujuan-dan-target", { mulai: b.nampak(page.getByRole("heading", { name: "Dasar dan Ukuran" })) });
    await b.pilih("Pilih bulan...", "Maret 2027");
    await b.isian("Berapa kali dilaksanakan").fill("2");
    await page.getByPlaceholder("Mis. Panitia Pelaksana").fill("Panitia Pelatihan");
    await b.isian("Kas Organisasi").fill("2000000");
    await foto("4-jadwal", { mulai: b.nampak(page.getByRole("heading", { name: "Pelaksanaan" })) });
    await foto("5-anggaran", { mulai: b.nampak(page.getByRole("heading", { name: "Rencana Anggaran" })), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.waitForURL(/program-kerja\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await b.tombol("Ajukan").waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("6-ajukan", { tandai: [b.tombol("Ajukan")] });
    await b.tombol("Ajukan").click();
    await b.teks(/^Diajukan$/).waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("7-menunggu");
  },
};
export default alur;
