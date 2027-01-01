import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { siapkanProdusen } from "../produsen-contoh";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await siapkanProdusen();
    await buka("/portal-produsen/profil");
    await foto("1-profil");
    await foto("2-tambah-gudang", { mulai: b.teks("Asal Kirim (Gudang / Pabrik)"), tandai: [b.teks("Tambah Asal Kirim")] });
    await b.teks("Tambah Asal Kirim").click();
    await page.getByPlaceholder("mis. Gudang Utama, Pabrik Sleman").fill("Bengkel Jahit");
    await page.getByPlaceholder(/Ketik nama kelurahan/).fill("Condong Catur");
    await page.getByRole("dialog").locator("li, button").filter({ hasText: /CONDONG CATUR/ }).first().click();
    await page.getByPlaceholder("Jalan, nomor rumah, RT/RW, patokan").fill("Jl. Contoh No. 8, RT 03 RW 01");
    await foto("3-isi-alamat", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.teks("Bengkel Jahit").waitFor();
    await b.nampak(page.locator("label").filter({ hasText: /^JNE/ })).click();
    await b.nampak(page.locator("label").filter({ hasText: /^J&T/ })).click();
    await foto("4-pilih-kurir", { mulai: b.nampak(page.getByRole("heading", { name: "Kurir Pengiriman" })), tandai: [b.tombol("Simpan Kurir")] });
    await b.tombol("Simpan Kurir").click();
    await b.teks("Kurir tersimpan.").waitFor();
  },
};
export default alur;
