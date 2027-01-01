import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { tandaTanganiSebagai } from "../bantu";
import { emailPengurus } from "../organisasi-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, password, buka, foto }) {
    const b = bantu(page);
    const { notulen } = await isiKerja();
    await buka(`/notulensi/${notulen}`);
    const judul = b.nampak(page.getByRole("heading", { name: "Tanda Tangan" }));
    await foto("1-salin-tautan", { mulai: judul, tandai: [b.tombol("Salin tautan")] });
    const kotak = page.locator("p.break-all");
    for (const peran of ["owner", "sekretaris"] as const) {
      await page.getByRole("button", { name: "Salin tautan", exact: true }).first().click();
      await kotak.waitFor();
      const tautan = (await kotak.textContent())!;
      await tandaTanganiSebagai(page, tautan, emailPengurus(peran), password, [/Tanda ?[Tt]angani/], /Sudah ditandatangani/);
      await page.reload();
      await page.waitForLoadState("networkidle");
      if (peran === "owner") await foto("2-satu-sudah", { mulai: judul });
    }
    await foto("3-bagikan", { mulai: judul, tandai: [b.tombol("Salin tautan bagikan")] });
  },
};
export default alur;
