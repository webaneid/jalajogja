import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { program, laporan } = await isiKerja();
    await buka(`/laporan/${laporan}/kegiatan/new`);
    await b.pilih("Pilih program...", "Pembinaan");
    await page.waitForTimeout(300);
    await b.nampak(page.locator("label").filter({ hasText: /^Nama kegiatan/ })).locator("input").fill("Kelas Usaha Angkatan Kedua");
    await page.locator("input[type=date]").first().fill("2026-12-12");
    await b.nampak(page.locator("label").filter({ hasText: /^Jumlah orang/ })).locator("input").fill("31");
    await foto("1-catat-kegiatan");
    await b.tombol("Simpan").click();
    await page.waitForURL(/laporan\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await buka(`/program-kerja/${program[0]}`);
    const judul = b.nampak(page.getByRole("heading", { name: "Kegiatan yang Sudah Ada" }));
    await foto("2-tautkan-kegiatan", { mulai: judul, tandai: [b.nampak(page.locator("button").filter({ hasText: "Tautkan kegiatan..." }))] });
    await b.pilih("Tautkan kegiatan...", "Kelas Usaha Angkatan Kedua");
    await b.teks("Kegiatan ditautkan").waitFor();
    await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await foto("3-tertaut", { mulai: b.nampak(page.getByRole("heading", { name: /Laporan Pelaksanaan/ })) });
  },
};
export default alur;
