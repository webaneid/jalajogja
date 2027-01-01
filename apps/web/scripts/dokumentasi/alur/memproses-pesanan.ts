import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";
import { pesananProdusen, produkProdusen, siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    const id = await siapkanProdusen(), produk = await produkProdusen(id);
    await pesananProdusen(id, produk, [{ nama: "Rina Kartika" }, { nama: "Hadi Santoso", jumlah: 3 }]);
    await buka("/portal-produsen/pesanan");
    await foto("1-pesanan-masuk");
    await buka("/portal-produsen/pengiriman");
    await foto("2-buat-batch", { tandai: [b.tautan("Buat Batch")] });
    await b.tautan("Buat Batch").click();
    await b.nampak(page.locator("label").filter({ hasText: "Pilih semua" })).click();
    await foto("3-pilih-pesanan", { tandai: [b.tombol(/^Buat Batch/)] });
    await b.tombol(/^Buat Batch/).click();
    await page.waitForURL(/pengiriman\/[0-9a-f-]{36}$/);
    await b.tombol("Cetak Label Batch").waitFor();
    await foto("4-cetak-label", { tandai: [b.tombol("Cetak Label Batch")] });
    const batch = page.url();
    await b.tombol("Cetak Label Batch").click();
    await b.teks("Print Format").waitFor();
    await foto("5-pilih-kertas");
    const jawab = page.waitForResponse((r) => r.headers()["content-type"] === "application/pdf");
    await page.getByRole("dialog").getByRole("button").filter({ hasText: "10cm x 15cm" }).click();
    await jawab;
    await page.waitForTimeout(1500);
    await page.goto(batch); await page.waitForLoadState("networkidle");
    await b.tombol("Input Resi").click();
    await b.nampak(page.getByPlaceholder("Nomor resi")).fill("CONTOH123456");
    await page.locator("input[type=file][accept='image/*']").first().setInputFiles(await fotoContoh("Foto Resi", "#334155", 600, 800));
    await foto("6-isi-resi", { tandai: [b.tombol("Kirim")] });
    await b.tombol("Kirim").click();
    await b.tombol("Ubah Resi").waitFor({ timeout: 20000 });
    await foto("7-terkirim", hp ? { mulai: b.tombol("Ubah Resi").locator("..").locator("..") } : {});
  },
};
export default alur;
