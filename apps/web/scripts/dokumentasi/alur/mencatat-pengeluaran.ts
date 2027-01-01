import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/finance/pengeluaran");
    await foto("1-catat-pengeluaran", { tandai: [b.tautan("Catat Pengeluaran")] });
    await b.tautan("Catat Pengeluaran").click();
    await page.getByPlaceholder("0", { exact: true }).fill("350000");
    await page.getByPlaceholder("mis. Toko ATK Maju Bersama").fill("Toko Alat Tulis Contoh");
    await page.getByPlaceholder("Deskripsi pengeluaran ini (opsional)").fill("Kertas dan tinta untuk sekretariat");
    await page.getByPlaceholder("mis. BCA").fill("Bank Contoh");
    await page.getByPlaceholder("mis. 1234567890").fill("9876543210");
    await foto("2-isi-form", { mulai: b.teks("Jumlah"), tandai: [b.tombol("Ajukan Pengeluaran")] });
    await b.tombol("Ajukan Pengeluaran").click();
    await page.waitForURL(/pengeluaran(\/[0-9a-f-]{36})?$/);
    await page.waitForLoadState("networkidle");
    if (page.url().endsWith("/pengeluaran")) { await b.tautan(/620-DIS/).click(); await page.waitForURL(/pengeluaran\/[0-9a-f-]{36}$/); }
    await b.tombol("Setujui").waitFor();
    const mulai = hp ? { mulai: b.teks("Tindakan") } : {};
    await foto("3-setujui", { ...mulai, tandai: [b.tombol("Setujui")] });
    await b.tombol("Setujui").click();
    await b.tombol("Tandai Sudah Dibayar").waitFor();
    await foto("4-tandai-dibayar", { ...mulai, tandai: [b.tombol("Tandai Sudah Dibayar")] });
    await b.tombol("Tandai Sudah Dibayar").click();
    await b.teks("Jurnal Akuntansi").waitFor();
    await foto("5-hasil");
  },
};
export default alur;
