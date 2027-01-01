import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/finance/pemasukan");
    await foto("1-catat-pemasukan", { tandai: [b.tautan("Catat Pemasukan")] });
    await b.tautan("Catat Pemasukan").click();
    await page.getByPlaceholder("0", { exact: true }).fill("500000");
    await page.getByPlaceholder(/mis. Ahmad Budi/).fill("Yusuf");
    await b.teks("Yusuf Ramadhan").click();
    await page.getByPlaceholder("Keterangan tambahan (opsional)").fill("Iuran tahunan 2027");
    await foto("2-isi-form", { ...(hp ? { mulai: b.teks("Jumlah") } : {}), tandai: [b.tombol("Catat Pemasukan")] });
    await b.tombol("Catat Pemasukan").click();
    await page.waitForURL(/pemasukan(\/[0-9a-f-]{36})?$/);
    await page.waitForLoadState("networkidle");
    if (page.url().endsWith("/pemasukan")) { await b.tautan(/620-PAY-\d+-00009/).click(); await page.waitForURL(/pemasukan\/[0-9a-f-]{36}$/); }
    await b.tombol("Konfirmasi Lunas").waitFor();
    await foto("3-konfirmasi-lunas", { ...(hp ? { mulai: b.teks("Tindakan Admin") } : {}), tandai: [b.tombol("Konfirmasi Lunas")] });
    await b.tombol("Konfirmasi Lunas").click();
    await b.teks("Jurnal Akuntansi").waitFor();
    await foto("4-hasil");
  },
};
export default alur;
