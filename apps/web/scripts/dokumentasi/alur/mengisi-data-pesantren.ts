import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  anggota: "Khadijah Amalia",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/pesantren");
    await page.waitForTimeout(800);
    const tambah = b.nampak(page.locator("main").getByRole("button", { name: /^Tambah/ }));
    await foto("1-tambah", { tandai: [tambah] });
    await tambah.click();
    await b.unggah("Foto Pesantren", await fotoContoh("Pesantren Contoh Hidayah", "#0f766e", 1200, 675));
    await b.isian("Nama Pesantren").fill("Pesantren Contoh Hidayah");
    await b.isian("Berdiri Sejak").fill("1998");
    await b.isian("Luas Area").fill("3 hektar");
    await b.isian("Nama Pimpinan").fill("KH. Contoh Mubarak");
    await foto("2-identitas");
    for (const l of ["Kurikulum Pendidikan", "Jenis Pondok", "Model Pendidikan", "Kategori Santri"]) await b.pilihDi(l, l === "Kategori Santri" ? "Putra dan Putri" : "");
    await foto("3-klasifikasi", { mulai: page.getByText("Klasifikasi").first() });
    await b.tag("Sediakan", "Pelatihan guru");
    await b.tag("Cari", "Seragam");
    await foto("4-sinergi", { mulai: page.getByText("Form Sinergi").first() });
    await b.isian("Santri Putra").fill("180");
    await b.isian("Santri Putri").fill("210");
    const telp = page.locator("main input[type=tel]:visible");
    await telp.nth(1).fill("81200000011");
    if (await telp.count() > 2 && await telp.nth(2).isEnabled()) await telp.nth(2).fill("81200000011");
    await foto("5-jumlah-kontak", { mulai: b.teks("Santri Putra") });
    await foto("6-simpan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.locator("main table:visible, main li:visible").filter({ hasText: "Pesantren Contoh Hidayah" }).first().waitFor();
    await page.waitForTimeout(800);
    await foto("7-tersimpan", { mulai: b.teks("Pesantren Contoh Hidayah") });
  },
};
export default alur;
