import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, buka, foto }) {
    const b = bantu(page), id = await isiTransaksi();
    await buka("/finance/billing/invoice");
    await foto("1-tab-verifikasi", { tandai: [b.tautan("Verifikasi")] });
    await b.tautan("Verifikasi").click();
    await page.waitForURL(/status=/);
    await page.waitForLoadState("networkidle");
    await foto("2-daftar-menunggu");
    await buka(`/finance/billing/invoice/${id[0]}`);
    await foto("3-riwayat-pembayaran", { mulai: b.teks("Riwayat Pembayaran"), tandai: [b.tombol("✓ Verifikasi"), b.tombol("Tolak")] });
    await b.tombol(/Klik untuk perbesar/).click();
    await foto("4-bukti-transfer");
    await page.mouse.click(8, 8);
    await b.tombol("✓ Verifikasi").click();
    await foto("5-nominal-diterima", { mulai: b.teks("Riwayat Pembayaran"), tandai: [b.tombol("Konfirmasi")] });
    await b.tombol("Konfirmasi").click();
    await b.teks("Dikonfirmasi").waitFor();
    await foto("6-lunas", { mulai: b.teks("Total Tagihan") });
    await buka(`/finance/billing/invoice/${id[3]}`);
    await b.tombol("Tolak").click();
    await page.getByPlaceholder("Tulis alasan penolakan untuk customer...").fill("Uang belum masuk ke rekening. Mohon kirim ulang bukti transfer.");
    await foto("7-tolak", { mulai: b.teks("Riwayat Pembayaran"), tandai: [b.tombol("Tolak Bukti Ini")] });
    await b.tombol("Tolak Bukti Ini").click();
    await b.teks("Ditolak").waitFor();
    await foto("8-ditolak", { mulai: b.teks("Riwayat Pembayaran") });
  },
};
export default alur;
