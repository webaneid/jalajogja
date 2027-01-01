import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await buka("/pengumuman");
    await foto("1-pengumuman-baru", { tandai: [b.teks("Pengumuman Baru")] });
    await b.teks("Pengumuman Baru").click();
    await page.getByPlaceholder("Judul pengumuman...").waitFor(); await page.waitForTimeout(1000);
    await page.getByPlaceholder("Judul pengumuman...").fill("Sekretariat pindah alamat");
    await page.locator(".ProseMirror:visible").first().fill("Mulai pekan depan sekretariat pindah ke Jl. Contoh No. 10. Jam layanan tetap sama.");
    await foto("2-judul-dan-isi");
    await b.opsi("Khusus anggota", "Publik");
    await b.opsi("Biasa", "Urgent");
    await page.locator("input[type=date]:visible").first().fill("2027-02-28");
    const terbit = b.tombol("Publikasikan");
    await foto("3-sasaran-dan-urgensi", { mulai: b.teks(/^Sasaran$/i), tandai: [terbit] });
    await terbit.click();
    await page.waitForURL(/pengumuman\/[0-9a-f-]{36}/, { timeout: 20000 });
    await buka("/pengumuman");
    await foto("4-daftar-pengumuman");
    await page.context().clearCookies();
    await bukaPublik("/post");
    await page.getByText("Sekretariat pindah alamat").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    await foto("5-di-website");
  },
};
export default alur;
