import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/toko/produk/new");
    await page.getByPlaceholder("Nama produk").fill("Jaket Forum");
    const angka = page.locator("input[type=number]:visible");
    await angka.nth(0).fill("140000"); await angka.nth(1).fill("200000"); await angka.nth(4).fill("600");
    await b.unggahMedia("Tambah Gambar", await fotoContoh("Jaket Forum", "#1e3a8a", 800, 800));
    const simpan = () => b.nampak(page.getByRole("button", { name: /^Simpan/ }));
    await simpan().click();
    await page.waitForURL(/produk\/[0-9a-f-]{36}\/edit/);
    await page.waitForLoadState("networkidle");
    await b.tombol("Produk Variasi").click();
    await foto("1-produk-variasi", { mulai: b.teks("Tipe Produk"), tandai: [b.tombol("Produk Variasi")] });
    await page.getByPlaceholder("Nama atribut baru (mis. Ukuran, Warna)").fill("Ukuran");
    await b.nampak(page.getByPlaceholder("Nama atribut baru (mis. Ukuran, Warna)").locator("xpath=..").getByRole("button", { name: "Tambah" })).click();
    const nilai = page.locator("input[placeholder*='nilai' i]:visible, input[placeholder*='Tambah' i]:visible").first();
    for (const u of ["M", "L"]) { await nilai.fill(u); await nilai.press("Enter"); }
    await foto("2-atribut", { mulai: b.teks("Atribut Produk"), tandai: [b.teks(/Generate Variasi dari Atribut/)] });
    await b.teks(/Generate Variasi dari Atribut/).click();
    await b.teks("Variasi (2)").waitFor();
    for (const i of [0, 1]) {
      await page.getByTitle("Edit variasi").locator("visible=true").nth(i).click();
      await page.locator("#var-stock").fill("12");
      if (!i) await foto("3-isi-variasi");
      await page.keyboard.press("Escape");
      await page.locator("#var-stock").waitFor({ state: "hidden" });
    }
    await foto("4-daftar-variasi", { mulai: b.teks("Atribut Produk") });
    await b.nampak(page.locator("button[role=combobox]").filter({ hasText: "Draft" })).click();
    await page.getByRole("option", { name: "Aktif", exact: true }).click();
    await simpan().click();
    await page.waitForTimeout(2500);
    await page.context().clearCookies();
    await bukaPublik("/produk/jaket-forum");
    await foto("5-di-website");
  },
};
export default alur;
