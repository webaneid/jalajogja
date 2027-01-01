import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    const { surat } = await isiKerja();
    await buka(`/letters/keluar/${surat[0]}`);
    await page.locator("input[value*='/sign/']").evaluateAll((x) => x.forEach((el) => { (el as HTMLInputElement).value = "https://jalakarta.com/forum-contoh/sign/..."; }));
    await foto("1-tambah-penerima", { tandai: [b.tautan("Tambah Penerima")] });
    await b.tautan("Tambah Penerima").click();
    await page.waitForURL(/bulk$/);
    for (const n of ["Dewi Lestari", "Umar Hidayat", "Yusuf Ramadhan"]) await b.tombol(new RegExp(n), false).click();
    await foto("2-pilih-penerima", { mulai: b.nampak(page.getByRole("heading", { name: "Kirim Massal" })) });
    await foto("3-pilih-nomor", { tandai: [b.tombol(/Generate 3 Salinan/, false)] });
    await b.tombol(/Generate 3 Salinan/, false).click();
    await page.waitForURL(/keluar\/[0-9a-f-]{36}$/, { timeout: 20000 });
    await b.tombol(/Tandai Semua Terkirim/, false).waitFor();
    await page.locator("input[value*='/sign/']").evaluateAll((x) => x.forEach((el) => { (el as HTMLInputElement).value = "https://jalakarta.com/forum-contoh/sign/..."; }));
    await foto("4-salinan-surat", { mulai: b.tombol("Kirim Email ke Semua") });
  },
};
export default alur;
