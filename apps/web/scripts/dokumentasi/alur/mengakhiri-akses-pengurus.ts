import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus");
    const edit = b.baris("Fauzan Azhari").getByRole("link").last();
    await foto("1-pilih-pengurus", { tandai: [edit] });
    await edit.click();
    await page.getByText("Akses Dashboard di Periode Ini").waitFor();
    console.log("EDIT:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(0, 900));
    const panel = page.getByText("Akses Dashboard di Periode Ini").locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]");
    await foto("2-akses-sekarang", { mulai: panel, tandai: [panel] });
    await panel.getByRole("combobox").click();
    await page.locator("[cmdk-item]").filter({ hasText: "Tidak diberi akses" }).click();
    await foto("3-cabut", { mulai: panel, tandai: [b.tombol("Simpan Peran")] });
    await b.tombol("Simpan Peran").click();
    await page.getByText("Tersimpan.").waitFor();
    await foto("4-nonaktifkan", { tandai: [b.tombol("Non-aktifkan")] });
    await b.tombol("Non-aktifkan").click();
    await b.tombol("Aktifkan").waitFor();
    await buka("/pengurus");
    await foto("5-hasil", { tandai: [b.baris("Fauzan Azhari")] });
    await buka("/pengurus/pengaturan");
    const aturan = page.locator("section").filter({ hasText: "Akses dashboard mengikuti periode" });
    console.log("PENEGAKAN:", (await aturan.innerText()).replace(/\s+/g, " "));
    await foto("6-ikut-periode", { tandai: [b.tombol("Nyalakan")] });
    await b.tombol("Nyalakan").click();
    console.log("KONFIRMASI:", (await aturan.innerText()).replace(/\s+/g, " "));
  },
};
export default alur;
