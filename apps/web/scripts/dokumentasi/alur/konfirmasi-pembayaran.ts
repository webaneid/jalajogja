import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { buatTagihan, isiKeranjang } from "./berbelanja";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await isiKeranjang(page, bukaPublik);
    await buatTagihan(page);
    await foto("1-tagihan");
    await foto("2-rekening", { mulai: b.teks("Total Tagihan") });
    const konfirmasi = b.nampak(page.locator("button").filter({ hasText: /Konfirmasi Pembayaran|Sudah Bayar|Sudah Transfer/ }));
    await konfirmasi.click();
    await page.waitForTimeout(600);
    const d = page.getByRole("dialog");
    await b.nampak(page.locator("input[type=file]").locator("xpath=..")).waitFor().catch(() => {});
    await page.locator("input[type=file]").last().setInputFiles(await fotoContoh("Bukti Transfer Contoh", "#334155", 800, 1000));
    const bank = b.nampak(page.getByPlaceholder("BCA, BRI..."));
    if (await bank.count()) await bank.fill("Bank Contoh");
    await b.nampak(page.locator("input[type=date]")).fill(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
    await page.waitForTimeout(800);
    const kirim = page.getByRole("button", { name: "Kirim Konfirmasi", exact: true });
    await foto("3-isi-konfirmasi");
    await foto("4-kirim", { mulai: kirim, tandai: [kirim] });
    await kirim.click();
    const tanya = page.getByRole("alertdialog");
    await tanya.waitFor();
    await foto("5-periksa-lagi");
    await tanya.getByRole("button").last().click();
    await b.teks("Pembayaran Anda Sedang Diverifikasi").waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    await foto("6-diverifikasi", { mulai: b.teks("Pembayaran Anda Sedang Diverifikasi") });
  },
};
export default alur;
