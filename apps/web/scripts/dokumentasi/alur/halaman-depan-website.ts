import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/pages/new");
    await page.waitForTimeout(1000);
    await page.getByPlaceholder("Judul halaman...").fill("Beranda");
    await b.opsi("Default (Artikel)", "Landing Page");
    await foto("1-pilih-landing-page", { tandai: [b.nampak(page.locator("button[role=combobox]").filter({ hasText: "Landing Page" }))] });
    await b.tombol("Tambah Section").click();
    await page.getByRole("dialog").getByText("Hero Banner").waitFor();
    await foto("2-pilihan-section");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    for (const s of ["Event Mendatang", "Donasi & Infaq"]) {
      await b.tombol("Tambah Section").click();
      await page.getByRole("dialog").getByText(s, { exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
    }
    const edit = b.nampak(page.getByRole("button", { name: "Edit", exact: true }));
    await foto("3-susunan-section", { tandai: [edit] });
    await edit.click();
    const d = page.getByRole("dialog");
    await d.getByPlaceholder("Judul utama").fill("Tempat anggota saling menguatkan");
    await d.getByPlaceholder("Paragraf deskripsi singkat...").fill("Belajar, berusaha, dan berbagi bersama alumni di seluruh Indonesia.");
    await foto("4-isi-section");
    await page.keyboard.press("Escape");
    await d.waitFor({ state: "hidden" });
    await b.tombol("Publikasikan").click();
    await page.waitForURL(/pages\/[0-9a-f-]{36}/, { timeout: 20000 });
    await page.waitForLoadState("networkidle");
    await buka("/website/pengaturan");
    await b.pilih(/Pilih halaman|Tentang|Beranda|bawaan/i, "Beranda");
    const simpan = b.tombol("Simpan");
    await foto("5-jadikan-beranda", { mulai: b.teks("Halaman beranda"), tandai: [simpan] });
    await simpan.click(); await b.sepi();
    await page.context().clearCookies();
    await bukaPublik("/");
    await foto("6-hasilnya");
  },
};
export default alur;
