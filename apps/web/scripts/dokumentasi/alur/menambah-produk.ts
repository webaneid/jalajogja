import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await siapkanProdusen();
    await buka("/portal-produsen/produk");
    await foto("1-tambah-produk", { tandai: [b.tautan(/Tambah Produk/)] });
    await b.tautan(/Tambah Produk/).click();
    await page.getByPlaceholder("Nama produk").waitFor();
    await page.waitForTimeout(1000);
    await page.getByPlaceholder("Nama produk").fill("Jaket Angkatan");
    await page.locator(".ProseMirror:visible").first().fill("Jaket bordir nama angkatan, bahan tebal dan nyaman.");
    await foto("2-nama-dan-deskripsi");
    const angka = page.locator("input[type=number]:visible");
    await angka.nth(0).fill("225000"); await angka.nth(1).fill("210000"); await angka.nth(2).fill("30"); await angka.nth(3).fill("600");
    await foto("3-harga-dan-stok", { mulai: b.teks("Harga & Stok") });
    await b.nampak(page.getByText("Tambah Gambar")).click();
    const d = page.getByRole("dialog");
    await d.getByRole("tab", { name: "Upload Baru" }).click();
    await d.locator("input[type=file]").setInputFiles(await fotoContoh("Jaket Angkatan", "#1e3a8a", 800, 800));
    await d.getByRole("button", { name: /Pilih Foto|Pilih \(1\)/ }).and(page.locator(":enabled")).waitFor({ timeout: 20000 });
    await d.getByRole("button", { name: /Pilih Foto|Pilih \(1\)/ }).click();
    await d.waitFor({ state: "hidden" });
    await foto("4-gambar", { mulai: b.teks("Gambar Produk") });
    const simpan = b.nampak(page.getByRole("button", { name: /^Simpan/ }));
    await foto("5-simpan", { tandai: [simpan] });
    await simpan.click();
    await page.waitForURL(/produk\/[0-9a-f-]{36}$/);
    await b.tombol("Tayangkan").waitFor();
    await foto("6-tayangkan", { tandai: [b.tombol("Tayangkan")] });
    await b.tombol("Tayangkan").click();
    await b.tombol("Arsipkan").waitFor();
    await bukaPublik("/produk/jaket-angkatan");
    await foto("7-di-website");
  },
};
export default alur;
