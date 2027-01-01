import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { produkProdusen, siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await produkProdusen(await siapkanProdusen());
    await buka("/portal-produsen/voucher");
    await foto("1-buat-voucher", { tandai: [b.tautan("Buat Voucher")] });
    await b.tautan("Buat Voucher").click();
    await page.getByPlaceholder("HEMAT5").fill("JAKET5");
    await page.getByPlaceholder("Promo akhir tahun").fill("Promo jaket bulan ini");
    await page.getByPlaceholder("5", { exact: true }).fill("5");
    await foto("2-isi-diskon");
    await b.nampak(page.locator("label").filter({ hasText: "Jaket Angkatan" })).click();
    await page.getByPlaceholder("Tanpa batas").first().fill("50");
    await page.getByPlaceholder("Tanpa batas").nth(1).fill("1");
    const simpan = b.nampak(page.locator("main").getByRole("button", { name: /Simpan|Buat Voucher/ }));
    await foto("3-produk-dan-batas", { mulai: b.teks("Berlaku untuk produk"), tandai: [simpan] });
    await simpan.click();
    await page.waitForURL(/voucher$/);
    await b.teks("JAKET5").waitFor();
    await b.sepi();
    await foto("4-hasil");
  },
};
export default alur;
