import type { Alur } from "../ambil-gambar";

/** Alur untuk panduan "Cara menambah anggota". Urutannya sama dengan langkah di panduan. */
const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const isian = (label: string) => page.locator("div.flex.flex-col", { has: page.locator("> label", { hasText: label }) }).last().locator("input, select").first();
    const pilih = async (tombol: string, opsi: string) => {
      await page.getByRole("combobox").filter({ hasText: tombol }).first().click();
      const cari = page.getByPlaceholder(/^(Cari|Ketik nama PC)/).last();
      await cari.fill(opsi);
      await page.getByRole("option", { name: opsi }).first().click();
    };
    const lanjut = page.getByRole("button", { name: "Simpan & Lanjutkan" });

    await buka("/members");
    await foto("1-daftar-anggota", { tandai: [page.getByRole("link", { name: "Tambah Anggota" })] });

    await page.getByRole("link", { name: "Tambah Anggota" }).click();
    await page.getByText("Data Identitas").waitFor();
    await isian("Nama Lengkap").fill("Rizki Maulana");
    await isian("Stambuk").fill("99100");
    await isian("Jenis Kelamin").selectOption("male");
    await isian("Tanggal Lahir").fill("1991-08-17");
    const lahir = page.getByPlaceholder("Ketik nama kabupaten / kota...");
    await lahir.pressSequentially("ponoro", { delay: 60 });
    await page.getByRole("button", { name: /Ponorogo/ }).first().click();
    await foto("2-data-identitas");

    await isian("Tahun Lulus KMI").fill("2010");
    await page.getByPlaceholder("Ketik atau pilih profesi...").click();
    await page.getByPlaceholder("Ketik atau pilih profesi...").pressSequentially("guru", { delay: 60 });
    await page.getByRole("button", { name: /guru/i }).first().click();
    await page.locator("select").filter({ hasText: "Bukan Wali Santri" }).selectOption("bukan");
    await pilih("Cari PC IKPM", "Jakarta");
    await foto("3-simpan-identitas", { mulai: page.getByText("Tempat Lahir"), tandai: [lanjut] });

    await lanjut.click();
    await page.getByText("Data Kontak").waitFor();
    await isian("Nomor HP").fill("81200000100");
    await isian("Email").fill("rizki.maulana@contoh.test");
    await foto("4-data-kontak");

    await isian("Status Domisili").selectOption("permanent");
    await pilih("Pilih provinsi", "Jawa Timur");
    await pilih("Pilih kabupaten/kota", "Ponorogo");
    await pilih("Pilih kecamatan", "Siman");
    await isian("Alamat Detail").fill("Jl. Contoh No. 1, RT 01/RW 01");
    await foto("5-alamat", { mulai: page.getByText("Alamat Domisili") });

    await lanjut.click();
    await page.getByRole("button", { name: "Tambah Riwayat Pendidikan" }).click();
    await isian("Jenjang").selectOption("SMA");
    await isian("Nama Institusi").fill("KMI Pondok Modern Gontor");
    await isian("Tahun Mulai").fill("2004");
    await isian("Tahun Selesai").fill("2010");
    await page.getByText("Ini adalah Pondok Modern Gontor").click();
    await isian("Kampus Gontor").selectOption({ index: 1 });
    await foto("6-pendidikan", { mulai: page.getByText("Riwayat Pendidikan").first(), tandai: [page.getByRole("button", { name: "Selesai" })] });

    await page.getByRole("button", { name: "Selesai" }).click();
    await page.waitForURL(/\/edit$/);
    await page.getByRole("button", { name: "Identitas" }).waitFor();

    await buka("/members?q=Rizki");
    await foto("7-hasil", { tandai: [page.getByText("Rizki Maulana").locator("visible=true").first()] });
  },
};
export default alur;
