import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { buatPesanan } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    const tagihan = await buatPesanan({ nomor: 1, nama: "Umar Hidayat", hp: "+6281200000012", jenis: "ticket", bayar: "pending" });
    await buka("/finance/billing/cicilan");
    await foto("1-buat-program", { tandai: [b.tautan("Buat Program")] });
    await b.tautan("Buat Program").click();
    await page.getByPlaceholder("Nabung Qurban 2026").fill("Cicilan Silaturahmi Nasional");
    await b.pilih("Pilih event + tiket", "Tiket Umum");
    const angka = page.locator("input[type=number]:visible");
    await angka.nth(0).fill("3"); await angka.nth(1).fill("10");
    await foto("2-isi-program", { ...(hp ? { mulai: b.teks("Nama Program") } : {}), tandai: [b.tombol("Simpan Program")] });
    await b.tombol("Simpan Program").click();
    await page.waitForURL(/cicilan\/[0-9a-f-]{36}$/);
    await b.tombol("Aktifkan").click(); await b.tombol("✓ Aktif").waitFor();
    await b.tombol("Publish ke Publik").click(); await b.tombol("✓ Tampil di Publik").waitFor();
    await foto("3-aktif-dan-tampil", { tandai: [b.tombol("✓ Aktif"), b.tombol("✓ Tampil di Publik")] });
    await page.context().clearCookies();
    await bukaPublik(`/invoice/${tagihan}`);
    await foto("4-pilihan-peserta", { mulai: b.teks(/Cicilan Silaturahmi/) });
  },
};
export default alur;
