import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/toko/asal-kirim");
    await foto("1-daftar", { tandai: [b.teks("Tambah Asal Kirim")] });
    await b.teks("Tambah Asal Kirim").click();
    await page.getByPlaceholder("mis. Gudang Utama, Pabrik Sleman").fill("Gudang Sleman");
    await page.getByPlaceholder(/Ketik nama kelurahan/).fill("Condong Catur");
    await page.getByRole("dialog").locator("li, button").filter({ hasText: /CONDONG CATUR/ }).first().click();
    await page.getByPlaceholder("Jalan, nomor rumah, RT/RW, patokan").fill("Jl. Contoh No. 20, RT 02 RW 05");
    await foto("2-isi-alamat", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.teks("Gudang Sleman").waitFor();
    await page.waitForTimeout(500);
    await foto("3-tersimpan");
    await buka("/toko/produk");
    await page.getByRole("link", { name: /edit|ubah/i }).or(page.locator("a[href$='/edit']")).locator("visible=true").first().click();
    await page.waitForURL(/edit/);
    await page.waitForLoadState("networkidle");
    await foto("4-pilih-di-produk", { mulai: b.teks("Asal Pengiriman") });
  },
};
export default alur;
