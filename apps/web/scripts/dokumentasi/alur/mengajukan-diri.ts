import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { bukaPendaftaranProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPendaftaranProdusen();
    await bukaPublik("/akun");
    const pintu = b.nampak(page.getByRole("link", { name: /Daftar Menjadi Produsen/ }));
    await foto("0-buka-formulir", { tandai: [pintu] });
    await pintu.click();
    await page.waitForURL(/akun\/produsen/);
    await b.nampak(page.locator("label").filter({ hasText: "Konveksi Amanah" })).click();
    await b.nampak(page.getByPlaceholder("Nama brand produk Anda")).fill("Amanah Apparel");
    await b.nampak(page.getByPlaceholder(/makanan ringan/)).fill("Kaus, jaket, seragam");
    await b.nampak(page.getByPlaceholder(/Ceritakan usaha/)).fill("Memproduksi kaus dan jaket sendiri sejak 2015 dengan delapan penjahit.");
    await b.nampak(page.getByText("Produk ini dibuat/dimiliki sendiri", { exact: false })).click();
    await foto("1-usaha-dan-brand", { mulai: b.teks("1. Usaha yang diajukan") });
    await b.nampak(page.locator("input[type=number][step='0.5']")).fill("10");
    await b.nampak(page.getByPlaceholder("Nama produk", { exact: true })).fill("Jaket Angkatan");
    await b.nampak(page.getByPlaceholder("Harga jual umum (Rp)")).fill("225000");
    await b.nampak(page.getByPlaceholder("Harga anggota (Rp)")).fill("210000");
    const pilih = page.waitForEvent("filechooser");
    await b.nampak(page.getByRole("button", { name: "Foto", exact: true })).click();
    await (await pilih).setFiles(await fotoContoh("Jaket Angkatan", "#1e3a8a", 800, 800));
    await b.teks("Ganti foto").waitFor({ timeout: 20000 });
    await foto("2-bagi-hasil-dan-contoh", { mulai: b.teks("3. Penawaran bagi hasil") });
    await b.nampak(page.locator("section").filter({ hasText: "5. Operasional pesanan" })).locator("input").first().fill("Ahmad Zulkifli");
    await b.nampak(page.getByPlaceholder(/^8x+$/)).fill("81200000900");
    await b.nampak(page.locator("input[type=number][max='999']")).fill("8");
    await b.nampak(page.getByRole("button", { name: /Dalam 2×24 jam/ })).click();
    await b.nampak(page.getByPlaceholder(/Ketik nama kabupaten/)).fill("Ponorogo");
    await b.nampak(page.locator("li button").filter({ hasText: /Ponorogo/i })).click();
    await foto("3-operasional", { mulai: b.teks("5. Operasional pesanan") });
    const kirim = b.nampak(page.getByRole("button", { name: /Kirim Pengajuan/i }));
    await foto("4-kirim", { tandai: [kirim] });
    await kirim.click();
    await b.teks("Pengajuan sedang ditinjau pengurus").waitFor({ timeout: 20000 });
    await foto("5-menunggu", { mulai: b.teks("Pengajuan sedang ditinjau pengurus") });
  },
};
export default alur;
