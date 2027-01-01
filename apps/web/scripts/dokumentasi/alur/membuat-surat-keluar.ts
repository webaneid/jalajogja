import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    await buka("/letters/keluar");
    await foto("1-surat-baru", { tandai: [b.tautan("Surat Baru")] });
    await b.tautan("Surat Baru").click();
    await page.waitForURL(/keluar\/new$/);
    await page.waitForLoadState("networkidle");
    const pilihan = (label: string) => b.nampak(page.locator("div").filter({ has: page.locator("> label").filter({ hasText: label }) }).last().locator("select"));
    await pilihan("Jenis Surat").selectOption({ label: "Surat Undangan" });
    await pilihan("Yang Mengeluarkan").selectOption({ index: 1 });
    await pilihan("Template Isi Surat").selectOption({ label: "Undangan Rapat" });
    await foto("2-jenis-dan-template");
    await b.tombol("Generate").click();
    await page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value.includes("/UND/")));
    await page.getByPlaceholder("Ketik nama penerima / instansi...").fill("Yayasan");
    await page.getByRole("button", { name: /Yayasan Contoh Madani/ }).waitFor();
    await foto("3-nomor-dan-penerima", { mulai: b.teks("Nomor Surat"), tandai: [b.tombol("Generate")] });
    await page.getByRole("button", { name: /Yayasan Contoh Madani/ }).first().dispatchEvent("mousedown");
    await page.waitForTimeout(1500);
    await foto("4-isi-surat", { mulai: b.teks(/^Isi Surat$/) });
    await foto("5-simpan-draft", { mulai: b.nampak(page.getByRole("heading", { name: "Surat Keluar Baru" })), tandai: [b.tombol("Simpan Draft")] });
    await b.tombol("Simpan Draft").click();
    await page.waitForURL(/keluar\/[0-9a-f-]{36}\/edit$/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    // Lampiran dan layout tanda tangan baru tersimpan setelah surat pernah disimpan
    await page.getByPlaceholder("mis. 1 (satu) berkas, — (jika tidak ada)").fill("1 (satu) berkas");
    await pilihan("Layout:").selectOption({ label: "1 TTD — Kanan" });
    await b.tombol(/Pilih pengurus|Assign/, false).click();
    await page.getByPlaceholder("Cari pengurus...").fill("Abdullah");
    await b.tombol(/Abdullah Hakim/, false).click();
    await foto("6-lampiran", { mulai: b.teks("Nomor Surat") });
    await foto("7-penandatangan", { mulai: b.teks(/^Tanda Tangan$/) });
    await b.tombol("Simpan Draft").click();
    await page.waitForTimeout(2500);
    await b.tautan("Detail Surat").click();
    await b.teks("Unduh PDF").waitFor();
    await page.locator("input[value*='/sign/']").evaluateAll((x) => x.forEach((el) => { (el as HTMLInputElement).value = "https://jalakarta.com/forum-contoh/sign/..."; }));
    await foto("8-halaman-surat", { tandai: [b.tombol(/Unduh PDF/, false)] });
  },
};
export default alur;
