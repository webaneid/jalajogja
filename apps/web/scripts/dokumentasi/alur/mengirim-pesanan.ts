import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiTransaksi } from "../transaksi-contoh";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page), id = await isiTransaksi();
    await buka("/toko/pesanan");
    await buka(`/toko/pesanan/invoice/${id[1]}`);
    const mulai = () => b.teks("Pengiriman & Fulfillment");
    await foto("1-proses-pesanan", { mulai: mulai(), tandai: [b.tombol("Proses Pesanan")] });
    await b.tombol("Proses Pesanan").click();
    await b.tombol("Selesai Packing").waitFor();
    await foto("2-cetak-label", { tandai: [b.nampak(page.getByRole("button", { name: /cetak label/i }))] });
    await b.nampak(page.getByRole("button", { name: /cetak label/i })).click();
    await b.teks("Print Format").waitFor();
    await foto("3-pilih-kertas");
    const jawab = page.waitForResponse((r) => r.headers()["content-type"] === "application/pdf");
    await page.getByRole("dialog").getByRole("button").filter({ hasText: "10cm x 15cm" }).click();
    await jawab;
    await page.waitForTimeout(1500);
    await buka(`/toko/pesanan/invoice/${id[1]}`);
    await page.getByPlaceholder(/Masukkan resi/).locator("visible=true").first().fill("CONTOH123456789");
    await foto("4-isi-resi", { mulai: mulai(), tandai: [b.tombol("Kirim")] });
    await b.tombol("Kirim").click();
    await b.teks("Resi pengiriman").waitFor();
    await foto("5-dikirim", { mulai: mulai() });
  },
};
export default alur;
