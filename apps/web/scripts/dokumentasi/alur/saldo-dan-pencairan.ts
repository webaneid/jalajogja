import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { pesananProdusen, produkProdusen, siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    const id = await siapkanProdusen(), produk = await produkProdusen(id);
    await pesananProdusen(id, produk, [{ nama: "Umar Hidayat", jumlah: 2, selesai: true }, { nama: "Khadijah Amalia", selesai: true }, { nama: "Rina Kartika" }]);
    await buka("/portal-produsen/saldo");
    await foto("1-saldo");
    await b.nampak(page.locator("summary").filter({ hasText: "00081" })).click();
    await foto("2-rincian", { mulai: b.teks("Laporan per pengiriman") });
    await buka("/portal-produsen/pencairan");
    await b.pilih("Pilih bank", "Bank Syariah Indonesia");
    await page.getByPlaceholder("mis. 0123456789").fill("1234567890");
    await page.getByPlaceholder("Sesuai buku tabungan").fill("Ahmad Zulkifli");
    await foto("3-isi-rekening", { mulai: b.teks("Rekening tujuan pencairan"), tandai: [b.tombol("Simpan rekening")] });
    await b.tombol("Simpan rekening").click();
    await b.tombol("Ganti rekening").waitFor();
    await b.sepi();
    await foto("4-ajukan", { mulai: b.teks("Yang akan diajukan"), tandai: [b.tombol(/^Ajukan pencairan/)] });
    await b.tombol(/^Ajukan pencairan/).click();
    await b.teks("Ajukan pencairan?").waitFor();
    await foto("5-konfirmasi", { tandai: [b.tombol("Ya, ajukan")] });
    await b.tombol("Ya, ajukan").click();
    await page.waitForURL(/pencairan\/[0-9a-f-]{36}$/);
    await b.sepi();
    await foto("6-diproses");
  },
};
export default alur;
