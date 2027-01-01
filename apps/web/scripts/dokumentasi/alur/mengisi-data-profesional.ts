import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/profesional");
    await page.waitForTimeout(800);
    const tambah = b.nampak(page.locator("main").getByRole("button", { name: /^Tambah/ }));
    await foto("1-tambah", { tandai: [tambah] });
    await tambah.click();
    await b.pilihDi("Status Pekerjaan", "ASN");
    await b.pilihDi("Bidang", "Pendidikan");
    const profesi = b.nampak(page.getByPlaceholder("Pilih atau ketik profesi..."));
    await profesi.fill("Guru");
    await page.waitForTimeout(400);
    await profesi.press("Enter");
    await page.keyboard.press("Tab");
    await b.isian("Instansi").fill("MAN Contoh");
    await foto("2-pekerjaan");
    const lokasi = b.nampak(page.locator("button[role=combobox]").filter({ hasText: "Pilih provinsi" }));
    if (await lokasi.count()) {
      await b.pilih("Pilih provinsi", "Jawa Timur");
      await page.waitForTimeout(600);
      await b.pilih("Pilih kabupaten/kota", "Kabupaten Ponorogo");
    }
    const ya = b.nampak(page.getByText("Apakah Anda membuka jasa profesional?").locator("xpath=..").getByRole("button").first());
    const tidak = b.nampak(page.getByText("Apakah Anda membuka jasa profesional?").locator("xpath=..").getByRole("button").nth(1));
    await tidak.click();
    await foto("3-buka-jasa", { tandai: [ya, tidak], mulai: page.getByText("Apakah Anda membuka jasa profesional?").first() });
    await foto("4-simpan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.locator("main table:visible, main li:visible").filter({ hasText: "Guru" }).first().waitFor();
    await page.waitForTimeout(800);
    await foto("5-tersimpan", { mulai: b.teks("Guru") });
  },
};
export default alur;
