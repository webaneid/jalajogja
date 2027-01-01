import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/finance/billing/invoice");
    await foto("1-buat-invoice", { tandai: [b.tautan("Buat Invoice")] });
    await b.tautan("Buat Invoice").click();
    await page.getByPlaceholder("Cari dari anggota atau ketik nama...").fill("Umar");
    await b.teks("Umar Hidayat").waitFor();
    await foto("2-cari-anggota");
    await b.teks("Umar Hidayat").click();
    await page.locator("select:visible").first().selectOption({ label: "Lainnya" });
    await page.getByPlaceholder("mis. Biaya pendaftaran").fill("Sewa stan bazar");
    await page.locator("input[type=number]:visible").first().fill("250000");
    await foto("3-isi-item", { mulai: b.teks("Item Tagihan") });
    await page.locator("input[type=date]:visible").fill(new Date(Date.now() + 7 * 86_400_000).toLocaleDateString("sv-SE"));
    await foto("4-simpan", { mulai: b.teks("Pengaturan Invoice"), tandai: [b.tombol("Buat Invoice")] });
    await b.tombol("Buat Invoice").click();
    await page.waitForURL(/invoice\/[0-9a-f-]{36}/);
    await b.teks("Total Tagihan").waitFor();
    await foto("5-hasil");
    await foto("6-tombol-konfirmasi", { mulai: b.teks("Total Tagihan"), tandai: [b.tombol("Konfirmasi Pembayaran")] });
    await b.tombol("Konfirmasi Pembayaran").click();
    await page.waitForTimeout(500);
    await foto("7-isi-pembayaran", { mulai: b.teks("Total Tagihan") });
  },
};
export default alur;
