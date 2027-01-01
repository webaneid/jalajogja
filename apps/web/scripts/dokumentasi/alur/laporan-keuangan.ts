import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/finance/dashboard");
    await foto("1-dashboard");
    await buka("/finance/laporan");
    await b.tombol(/Laporan Laba Rugi/, false).click();
    const tanggal = page.locator("input[type=date]:visible");
    await tanggal.nth(0).fill("2026-01-01");
    await foto("2-pilih-laporan", { tandai: [b.tombol(/Laporan Laba Rugi/, false), b.tombol("Generate Laporan")] });
    await b.tombol("Generate Laporan").click();
    await b.teks("Total Pendapatan").waitFor();
    await foto("3-laba-rugi", { mulai: b.teks("Dari Tanggal") });
    await b.tombol(/Arus Kas Bulanan/, false).click();
    await b.tombol("Generate Laporan").click();
    await b.teks("Saldo Kumulatif").waitFor();
    await foto("4-arus-kas-bulanan", { mulai: b.teks("Dari Tanggal") });
    await b.tombol(/Buku Besar/, false).click();
    await b.pilih("Pilih akun...", "1102");
    await b.tombol("Generate Laporan").click();
    await b.teks("No. Ref").waitFor();
    await foto("5-buku-besar", { mulai: b.teks("Dari Tanggal") });
  },
};
export default alur;
