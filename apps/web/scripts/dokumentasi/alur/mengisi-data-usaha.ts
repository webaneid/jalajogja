import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/usaha");
    await page.waitForTimeout(800);
    const tambah = b.nampak(page.locator("main").getByRole("button", { name: /^Tambah/ }));
    await foto("1-tambah", { tandai: [tambah] });
    await tambah.click();
    await b.unggah("Logo Usaha", await fotoContoh("PN", "#0f766e", 600, 600));
    await b.unggah("Foto Sampul Usaha", await fotoContoh("Percetakan Nusantara", "#0f766e", 1200, 675));
    await foto("2-foto");
    await b.isian("Nama Usaha").fill("Percetakan Nusantara");
    await b.isian("Deskripsi").fill("Cetak undangan, buku, dan spanduk untuk sekolah, pesantren, dan komunitas.");
    await foto("3-identitas", { mulai: page.getByText("Identitas Usaha") });
    await b.pilihDi("Kategori", "Jasa");
    await b.pilihDi("Sektor", "Kreatif");
    const bidang = b.nampak(page.getByPlaceholder(/Ketik atau pilih bidang usaha/));
    await bidang.fill("Percetakan");
    await page.waitForTimeout(500);
    await bidang.press("Enter");
    await b.tag("Sediakan", "Cetak undangan");
    await b.tag("Cari", "Kertas");
    await page.locator("main").last().click({ position: { x: 4, y: 4 } });
    await page.waitForTimeout(300);
    await foto("4-sinergi", { mulai: page.getByText("Form Sinergi") });
    await b.pilihDi("Legalitas", "CV");
    await b.pilihDi("Posisi", "Direktur");
    await b.pilihDi("Karyawan", "5");
    await b.pilihDi("Cabang", "Tidak Ada");
    await b.pilihDi("Omzet", "Di bawah");
    await foto("5-skala", { mulai: page.getByText("Skala Usaha").first() });
    await b.pilih("Pilih provinsi", "Jawa Timur");
    await page.waitForTimeout(600);
    await b.pilih("Pilih kabupaten/kota", "Kabupaten Ponorogo");
    await page.waitForTimeout(600);
    await b.pilih("Pilih kecamatan", "Slahung");
    await b.nampak(page.locator("main input[type=tel]").nth(0)).fill("81200000012");
    const wa = page.locator("main input[type=tel]:visible").nth(1);
    if (await wa.count() && await wa.isEnabled()) await wa.fill("81200000012");
    await foto("6-alamat-kontak", { mulai: page.getByText("Alamat Usaha").first() });
    await b.tombol("Simpan").scrollIntoViewIfNeeded();
    await foto("7-simpan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.locator("main table:visible, main li:visible").filter({ hasText: "Percetakan Nusantara" }).first().waitFor();
    await page.waitForTimeout(800);
    await foto("8-tersimpan", { mulai: b.teks("Percetakan Nusantara") });
  },
};
export default alur;
