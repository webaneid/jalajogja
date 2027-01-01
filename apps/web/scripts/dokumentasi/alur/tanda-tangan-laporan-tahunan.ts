import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { tandaTanganiSebagai } from "../bantu";
import { emailPengurus } from "../organisasi-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, password, buka, foto }) {
    const b = bantu(page);
    const { laporan } = await isiKerja();
    await buka(`/laporan/${laporan}`);
    await foto("1-minta-tanda-tangan", { tandai: [b.tombol("Minta Tanda Tangan")] });
    await b.tombol("Minta Tanda Tangan").click();
    await b.tombol("Buat tautan tanda tangan").waitFor();
    await foto("2-pilih-penanda", { tandai: [b.tombol("Buat tautan tanda tangan")] });
    await b.tombol("Buat tautan tanda tangan").click();
    await b.teks("Menunggu Tanda Tangan").waitFor({ timeout: 40000 });
    await foto("3-salin-tautan", { tandai: [b.tombol("Salin tautan")] });
    const kotak = page.locator("p.break-all");
    for (const peran of ["owner", "sekretaris"] as const) {
      await page.getByRole("button", { name: "Salin tautan", exact: true }).first().click();
      await kotak.waitFor();
      await tandaTanganiSebagai(page, (await kotak.textContent())!, emailPengurus(peran), password, [/Tanda Tangani Laporan/], /Sudah ditandatangani/);
      await page.reload();
      await page.waitForLoadState("networkidle");
    }
    await foto("4-terkunci", { tandai: [b.tombol("Cabut tanda tangan")] });
  },
};
export default alur;
