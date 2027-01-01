import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiTransaksi();
    await buka("/event/acara");
    await b.tautan("Silaturahmi Nasional").click();
    await page.waitForURL(/acara\/[0-9a-f-]{36}/);
    await page.goto(page.url().replace(/\/edit$/, ""));
    await b.teks("Daftar Pendaftar").waitFor();
    await foto("1-halaman-event", { tandai: [b.tautan("Check-in"), b.tautan("Edit")] });
    await foto("2-daftar-pendaftar", { mulai: b.teks("Daftar Pendaftar") });
    const baris = b.nampak(page.locator("tr, li").filter({ hasText: "Rina Kartika" }));
    await b.teks("Lihat bukti").click();
    await foto("3-bukti-bayar");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    if (await page.locator("img[alt='Bukti Bayar']").count()) await page.mouse.click(8, 8);
    await b.nampak(baris.getByTitle("Konfirmasi Pembayaran")).click();
    if (await b.tombol("Ya, lanjutkan").count()) await b.tombol("Ya, lanjutkan").click();
    await page.waitForTimeout(1500);
    await foto("4-terkonfirmasi", { mulai: b.teks("Daftar Pendaftar") });
  },
};
export default alur;
