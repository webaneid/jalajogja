import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/pengaturan/role");
    await foto("1-buat-role", { tandai: [b.tombol("Buat Role")] });
    await b.tombol("Buat Role").click();
    await page.getByPlaceholder("Contoh: Divisi Media").fill("Admin Website");
    await page.getByPlaceholder("Jelaskan fungsi role ini").fill("Menulis berita dan mengunggah foto");
    const dialog = page.getByRole("dialog");
    console.log("DIALOG:", (await dialog.innerText()).replace(/\s+/g, " "));
    for (const [modul, kolom] of [["Website", "Full"], ["Media", "Full"]]) {
      const judul = await dialog.locator("div.grid").first().locator("> div").allInnerTexts();
      await dialog.locator("div.grid").filter({ has: page.locator("> div.font-medium", { hasText: modul }) }).last().locator("> div").nth(judul.indexOf(kolom!)).locator("button, input").first().click();
    }
    await dialog.evaluate((d) => d.scrollTo(0, 0));
    await foto("2-isi-role");
    await dialog.getByRole("button", { name: /^(Simpan|Buat)/ }).last().click();
    await b.baris("Admin Website").waitFor();
    await foto("3-role-jadi", { tandai: [b.baris("Admin Website")] });

    await buka("/pengurus/staf");
    await page.getByText("Orang luar").click();
    await page.getByPlaceholder("Nama *").fill("Rahmat Kurniawan");
    await page.getByPlaceholder("Email *").fill("rahmat.kurniawan@contoh.test");
    await page.getByPlaceholder("Jabatan *").fill("Admin Website");
    await b.pilih("Pilih role kustom", "Admin Website");
    await foto("4-isi-staf", { tandai: [b.tombol("Tambah")] });
    await b.tombol("Tambah").click();
    await b.baris("Rahmat Kurniawan").waitFor();
    await page.waitForTimeout(1500);
    console.log("STAF:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(0, 900));
    await buka("/pengurus/staf");
    await foto("5-hasil", { tandai: [b.baris("Rahmat Kurniawan")] });
  },
};
export default alur;
