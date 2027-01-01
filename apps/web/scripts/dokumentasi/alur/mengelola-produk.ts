import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/toko/produk");
    await foto("1-produk-baru", { tandai: [b.teks("Produk Baru")] });
    await b.teks("Produk Baru").click();
    await page.getByPlaceholder("Nama produk").waitFor();
    await page.waitForTimeout(1000); // isian yang terlalu cepat terhapus saat formulir selesai dimuat
    await page.getByPlaceholder("Nama produk").fill("Topi Forum");
    await page.locator(".ProseMirror:visible").first().fill("Topi bordir logo forum, ukuran bisa diatur.");
    await foto("2-nama-dan-deskripsi");
    const angka = page.locator("input[type=number]:visible");
    await angka.nth(0).fill("35000"); await angka.nth(1).fill("60000"); await angka.nth(2).fill("50000");
    await angka.nth(3).fill("40"); await angka.nth(4).fill("150");
    await foto("3-harga-dan-stok", { mulai: b.teks("Harga & Stok") });
    await b.unggahMedia("Tambah Gambar", await fotoContoh("Topi Forum", "#9f1239", 800, 800));
    await foto("4-gambar", { mulai: b.teks("Gambar Produk") });
    await b.nampak(page.locator("button[role=combobox]").filter({ hasText: "— Tanpa kategori —" })).click();
    await page.getByRole("option", { name: "Pakaian" }).click();
    await b.nampak(page.locator("button[role=combobox]").filter({ hasText: "Draft" })).click();
    await page.getByRole("option", { name: "Aktif", exact: true }).click();
    const simpan = b.nampak(page.getByRole("button", { name: /^Simpan/ }));
    await foto("5-aktif-dan-simpan", { mulai: b.nampak(page.getByText("Kategori", { exact: true })), tandai: [simpan] });
    await simpan.click();
    await page.waitForURL(/produk\/[0-9a-f-]{36}\/edit/);
    await buka("/toko/produk");
    await foto("6-daftar-produk", hp ? {} : { tandai: [b.baris("Topi Forum")] });
    await page.context().clearCookies();
    await bukaPublik("/produk/topi-forum");
    await foto("7-di-website");
  },
};
export default alur;
