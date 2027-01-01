import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "bendahara",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/finance/akun");
    await foto("1-daftar-akun", { tandai: [b.tombol("Tambah Akun")] });
    for (const [label, akun] of [["Kas Tunai (default)", "Kas Tunai"], ["Rekening Bank (default)", "1102"], ["Pendapatan Iuran", "Pendapatan Iuran"], ["Pendapatan Usaha (Toko)", "Pendapatan Usaha"]] as const) {
      await page.getByRole("combobox").filter({ hasText: "— Pilih akun —" }).first().click();
      await page.locator("[cmdk-input]:visible").fill(akun);
      if (label.startsWith("Rekening")) await foto("2-pilih-akun");
      await page.locator("[cmdk-item]:visible").filter({ hasText: akun }).first().click();
    }
    for (const akun of ["Pendapatan Event", "Dana Titipan Donasi", "Beban Operasional"]) {
      const sisa = page.getByRole("combobox").filter({ hasText: "— Pilih akun —" });
      if (!await sisa.count()) break;
      await sisa.first().click();
      await page.locator("[cmdk-input]:visible").fill(akun);
      await page.locator("[cmdk-item]:visible").filter({ hasText: akun }).first().click();
    }
    await foto("3-simpan-mapping", { mulai: b.teks("Pengaturan Mapping Akun"), tandai: [b.tombol("Simpan Mapping")] });
    await b.tombol("Simpan Mapping").click();
    await b.teks("Mapping berhasil disimpan.").waitFor();
    await foto("4-tersimpan", { mulai: b.teks("Pengaturan Mapping Akun") });
    await buka("/finance/akun");
    await b.tombol("Tambah Akun").click();
    await page.getByPlaceholder("mis. 1101").fill("5400");
    await page.locator("select:visible").first().selectOption({ label: "Beban" });
    await page.getByPlaceholder("mis. Kas Tunai").fill("Beban Konsumsi");
    await foto("5-akun-baru", { mulai: b.teks("Daftar Akun (Chart of Accounts)") });
  },
};
export default alur;
