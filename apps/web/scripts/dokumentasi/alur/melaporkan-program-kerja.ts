import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

// BELUM BISA DIJALANKAN: tombol "Tambah laporan" kembali ke daftar program (temuan 41). Panduannya ditahan sampai diperbaiki.
const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { program } = await isiKerja();
    await buka(`/program-kerja/${program[0]}`);
    const judul = b.nampak(page.getByRole("heading", { name: /Laporan Pelaksanaan/ }));
    await foto("1-tambah-laporan", { mulai: judul, tandai: [b.tautan("Tambah laporan")] });
    await b.tautan("Tambah laporan").click();
    await page.waitForURL(/pelaksanaan\/baru/);
    await page.waitForLoadState("networkidle");
    await b.isian("Nama kegiatan").fill("Kelas Usaha Angkatan Kedua");
    await page.locator("input[type=date]").first().fill("2026-12-12");
    await b.isian("Jumlah hadir").fill("31");
    await b.isian("Bidang pembinaan").fill("Kewirausahaan");
    await page.getByLabel("Capaian").click();
    await page.keyboard.type("Tiga puluh satu anggota menyelesaikan rencana usahanya.");
    await page.waitForTimeout(600);
    await foto("2-ringkasan");
    await b.pilih("Pilih...", "tercapai");
    await b.isian("Kendala dan tindak lanjut").fill("Waktu praktik kurang. Kelas berikutnya ditambah satu jam.");
    await b.isian("Kas Organisasi").fill("1500000");
    await foto("3-evaluasi-dan-anggaran", { mulai: b.nampak(page.getByRole("heading", { name: "Evaluasi" })) });
    await foto("4-dokumentasi", { mulai: b.nampak(page.getByRole("heading", { name: "Dokumentasi" })) });
    await foto("5-simpan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.waitForURL(/pelaksanaan\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("6-berkas-dan-verifikasi", { mulai: b.nampak(page.getByRole("heading", { name: "Berkas Laporan Lengkap" })), tandai: [b.tombol("Verifikasi")] });
    await b.tombol("Verifikasi").click();
    await b.teks(/^Diverifikasi .*oleh|^Diverifikasi .+/).waitFor();
  },
};
export default alur;
