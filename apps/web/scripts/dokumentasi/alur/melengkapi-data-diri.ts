import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Yusuf Ramadhan",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/lengkapi");
    await b.teks("Data Identitas").waitFor();
    await page.waitForTimeout(800);
    await foto("1-data-identitas");
    await b.nampak(page.getByPlaceholder("Ketik atau pilih profesi...")).fill("Wira");
    await page.waitForTimeout(500);
    await b.nampak(page.locator("main li button").filter({ hasText: "Wira" })).click().catch(() => console.log("profesi: tidak ada pilihan"));
    await b.nampak(page.locator("select").filter({ hasText: "Bukan Wali Santri" })).selectOption("bukan");
    await foto("2-simpan-lanjutkan", { tandai: [b.tombol(/Simpan & Lanjutkan/, false)] });
    await b.tombol(/Simpan & Lanjutkan/, false).click();
    await b.teks("Status Domisili").waitFor();
    await page.waitForTimeout(800);
    await foto("3-kontak");
    await foto("4-alamat", { mulai: b.teks("Status Domisili") });
    await b.tombol(/Simpan & Lanjutkan/, false).click();
    await b.teks("Riwayat Pendidikan").waitFor();
    await b.nampak(page.locator("main").getByRole("button", { name: /Tambah/ })).click();
    await b.nampak(page.getByPlaceholder("Nama sekolah / universitas")).fill("Universitas Contoh");
    await b.nampak(page.locator("select").filter({ hasText: "S1" })).selectOption("S1");
    await page.waitForTimeout(600);
    const selesai = b.nampak(page.locator("main").getByRole("button", { name: /Simpan|Selesai/ }));
    await foto("5-pendidikan", { tandai: [selesai] });
    await selesai.click();
    // Yusuf sudah anggota aktif: tidak boleh disebut belum mendaftar
    const popup = page.getByRole("dialog");
    await popup.getByText(/Anda sudah menjadi anggota/).waitFor();
    await popup.getByRole("button", { name: "Nanti saja" }).waitFor();
    if (await page.getByText(/belum selesai|Langkah \d/).count()) throw new Error("anggota aktif disebut belum mendaftar");
    await page.waitForTimeout(1500);
    await foto("6-selesai");
  },
};
export default alur;
