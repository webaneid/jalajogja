import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await buka("/finance/billing/voucher");
    await foto("1-buat-voucher", { tandai: [b.tautan("Buat Voucher")] });
    await b.tautan("Buat Voucher").click();
    await page.getByPlaceholder("LOMBA100").fill("MADU20");
    await page.getByPlaceholder("Hadiah Lomba 17an").fill("Promo madu bulan ini");
    await page.locator("input[type=number]:visible").first().fill("20");
    await foto("2-isi-voucher");
    await page.locator("label:visible").filter({ hasText: "Madu Hutan 500 ml" }).first().click();
    await page.getByPlaceholder("Tak terbatas").first().fill("50");
    await page.getByPlaceholder("Tak terbatas").nth(1).fill("1");
    await foto("3-sasaran-dan-batas", { mulai: b.teks("Item Ditargetkan"), tandai: [b.tombol("Simpan Voucher")] });
    await b.tombol("Simpan Voucher").click();
    await page.waitForURL((u) => !u.pathname.endsWith("/new"));
    await buka("/finance/billing/voucher");
    await foto("4-hasil", hp ? {} : { tandai: [b.baris("MADU20")] });
  },
};
export default alur;
