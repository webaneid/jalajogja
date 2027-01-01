import type { Page } from "playwright";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

/** Produk sampai keranjang; dipakai juga oleh alur lain. */
export async function isiKeranjang(page: Page, bukaPublik: (p: string) => Promise<void>, slug = "madu-hutan") {
  const b = bantu(page);
  await bukaPublik(`/produk/${slug}`);
  await b.nampak(page.locator("main button").filter({ hasText: /Beli Sekarang/ })).click();
  await page.waitForTimeout(1500);
  await bukaPublik("/checkout");
  await page.locator("main").getByText("Informasi Pemesan").first().waitFor();
  await page.waitForTimeout(800);
}

/** Checkout dengan ambil sendiri sampai tagihan jadi. */
export async function buatTagihan(page: Page) {
  const b = bantu(page);
  const lanjut = () => b.nampak(page.locator("main button").filter({ hasText: /Lanjut/ })).click();
  await lanjut();
  await b.nampak(page.locator("main button, main label").filter({ hasText: /Ambil Sendiri/ })).click();
  await page.waitForTimeout(600);
  await lanjut();
  await b.nampak(page.locator("main button").filter({ hasText: /Buat Invoice/ })).click();
  await page.waitForURL("**/invoice/**", { timeout: 20000 });
  await page.waitForTimeout(1000);
}

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/produk");
    await foto("1-daftar-produk");
    await bukaPublik("/produk/kaus-forum");
    await b.nampak(page.locator("main button").filter({ hasText: /^L$/ })).click();
    await page.waitForTimeout(400);
    const masuk = b.nampak(page.locator("main button").filter({ hasText: /Beli Sekarang/ }));
    await foto("2-pilih-produk", { tandai: [masuk] });
    await masuk.click();
    await page.getByText("Produk berhasil ditambahkan!").waitFor();
    await page.waitForTimeout(400);
    await bukaPublik("/keranjang");
    const lanjut = b.nampak(page.locator("main a, main button").filter({ hasText: /Konfirmasi Detail/ }));
    await foto("3-keranjang", { tandai: [lanjut] });
    await lanjut.click();
    await page.locator("main").getByText("Informasi Pemesan").first().waitFor();
    await page.waitForTimeout(800);
    await foto("4-data-pemesan");
    await b.nampak(page.locator("main button").filter({ hasText: /Lanjut/ })).click();
    await page.waitForTimeout(1200);
    await b.nampak(page.locator("main button, main label").filter({ hasText: "Kirim via Kurir" })).click();
    await b.tombol(/Tambah alamat baru/, false).click();
    const d = page.getByRole("dialog");
    await d.getByPlaceholder(/mis. Rumah/).fill("Rumah");
    await d.locator("input").nth(1).fill("Umar Hidayat");
    await d.locator("input[type=tel]").fill("81200000012");
    await d.getByPlaceholder(/Ketik nama kelurahan/).fill("Condong Catur");
    await d.getByText(/^CONDONG CATUR/i).first().click();
    await d.locator("textarea").fill("Jl. Contoh No. 12, RT 01 RW 02, rumah pagar hijau");
    await d.getByRole("button", { name: "Simpan" }).click();
    await d.waitFor({ state: "hidden" });
    await page.waitForTimeout(500);
    await foto("5-pengiriman");
    await b.nampak(page.locator("main button").filter({ hasText: /Lanjut/ })).click();
    await page.waitForTimeout(6000);
    const layanan = b.nampak(page.locator("main label").filter({ has: page.locator("input[type=radio]") }));
    if (await layanan.count()) await layanan.click();
    await page.waitForTimeout(500);
    const buat = b.nampak(page.locator("main button").filter({ hasText: /Buat Invoice/ }));
    await foto("6-pilih-kurir");
    await foto("7-buat-invoice", { tandai: [buat] });
    await buat.click();
    await page.waitForURL("**/invoice/**", { timeout: 20000 });
    await page.waitForTimeout(1000);
    await foto("8-tagihan");
  },
};
export default alur;
