import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/donasi/transaksi");
    await foto("1-input-donasi", { tandai: [b.teks("Input Donasi")] });
    await b.teks("Input Donasi").click();
    await page.waitForURL(/transaksi\/new/);
    await b.pilih("Donasi Umum (tanpa campaign)", "Beasiswa Santri Berprestasi");
    await page.getByPlaceholder("Nama lengkap").fill("Hadi Santoso");
    await foto("2-data-donatur");
    await page.getByPlaceholder("0", { exact: true }).fill("300000");
    await foto("3-pembayaran", { mulai: b.teks("Pembayaran"), tandai: [b.tombol("Simpan Donasi")] });
    await b.tombol("Simpan Donasi").click();
    await b.teks("Donasi berhasil dicatat!").waitFor();
    await foto("4-tercatat", { tandai: [b.teks("Lihat Detail")] });
    await b.teks("Lihat Detail").click();
    await b.tombol("Konfirmasi Diterima").waitFor();
    await foto("5-konfirmasi-diterima", { ...(hp ? { mulai: b.teks("Tindakan") } : {}), tandai: [b.tombol("Konfirmasi Diterima")] });
    await b.tombol("Konfirmasi Diterima").click();
    await b.tombol("Konfirmasi Diterima").waitFor({ state: "hidden" });
    await foto("6-hasil");
  },
};
export default alur;
