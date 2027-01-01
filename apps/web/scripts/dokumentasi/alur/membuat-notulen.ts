import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/notulensi");
    await foto("1-buat-notulen", { tandai: [b.tautan("Buat Notulen")] });
    await b.tautan("Buat Notulen").click();
    await page.waitForURL(/notulensi\/new$/);
    await page.waitForLoadState("networkidle");
    await b.isian("Judul rapat / perihal").fill("Rapat Evaluasi Akhir Tahun");
    await b.pilihDi("Pimpinan rapat", "Abdullah Hakim").catch(() => b.pilih("Pilih pengurus...", "Abdullah Hakim"));
    await page.locator("input[type=date]").first().fill("2026-12-30");
    await page.locator("input[type=time]").nth(0).fill("09:00");
    await page.locator("input[type=time]").nth(1).fill("11:30");
    await b.isian("Tempat").fill("Sekretariat Forum");
    await foto("2-data-rapat");
    for (const nama of ["Abdullah Hakim", "Siti Rahmawati", "Fauzan Azhari"]) {
      await b.pilih("Tambah peserta...", nama);
      await page.waitForTimeout(300);
    }
    await foto("3-daftar-hadir", { mulai: b.nampak(page.getByRole("heading", { name: /Daftar hadir/ })) });
    await page.getByPlaceholder("Judul agenda").fill("Evaluasi kelas usaha");
    await page.getByLabel("Pembahasan agenda 1").click();
    await page.keyboard.type("Kelas pertama diikuti 34 anggota. Peserta meminta kelas lanjutan.");
    await page.getByLabel("Keputusan agenda 1").click();
    await page.keyboard.type("Kelas lanjutan diadakan pada Maret 2027.");
    await b.tombol(/Tambah tugas/, false).click();
    await page.getByPlaceholder("Apa yang dikerjakan").fill("Menyusun jadwal kelas lanjutan");
    await b.pilih("Penanggung jawab", "Siti Rahmawati");
    await page.getByLabel("Tenggat").fill("2027-01-31");
    await page.waitForTimeout(700);
    await foto("4-agenda", { mulai: b.nampak(page.getByRole("heading", { name: /^Agenda/ })) });
    await foto("5-simpan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.waitForURL(/notulensi\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("6-tersimpan", { tandai: [b.tautan("Pratinjau")] });
    await b.tautan("Pratinjau").click();
    await page.waitForURL(/pratinjau$/);
    await page.waitForTimeout(2000);
    await foto("7-pratinjau", { tandai: [b.tautan("Buka PDF")] });
  },
};
export default alur;
