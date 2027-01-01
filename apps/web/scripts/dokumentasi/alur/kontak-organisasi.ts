import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto, bukaPublik }) {
    const b = bantu(page);
    await buka("/settings/contact");
    await foto("1-email-dan-telepon");
    await b.pilih("Pilih provinsi", "Jawa Timur");
    await b.pilih("Pilih kabupaten/kota", "Ponorogo");
    await page.getByPlaceholder("Nama jalan, nomor, RT/RW, gedung, lantai, dll.").fill("Jl. Contoh No. 10");
    await foto("2-alamat", { mulai: b.teks("Alamat Organisasi") });
    await page.getByPlaceholder("username (tanpa @)").first().fill("forumcontoh");
    const simpan = b.tombol("Simpan");
    await foto("3-sosial-media", { mulai: b.teks(/^Sosial Media$/), tandai: [simpan] });
    await simpan.click(); await b.sepi();
    await page.context().clearCookies();
    await bukaPublik("/post");
    await foto("4-di-bawah-website", { mulai: b.teks("Contact Us") });
  },
};
export default alur;
