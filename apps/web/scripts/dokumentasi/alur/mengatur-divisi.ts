import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/periode");
    const baris = b.baris("Periode 2026–2028");
    await foto("1-buka-divisi", { tandai: [baris.getByRole("link", { name: "Divisi" })] });
    await baris.getByRole("link", { name: "Divisi" }).click();
    await b.tombol("Tambah Divisi").waitFor();
    await foto("2-daftar-divisi", { tandai: [b.tombol("Tambah Divisi")] });
    await b.tombol("Tambah Divisi").click();
    await page.getByPlaceholder("mis. Bidang Kaderisasi").fill("Divisi Pendidikan");
    await page.getByPlaceholder("mis. SEKR").fill("PDK");
    await page.locator("form input[type=number]").fill("4");
    await foto("3-isi-divisi", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.baris("Divisi Pendidikan").waitFor();
    await b.baris("Divisi Pendidikan").getByRole("button", { name: "Hak akses" }).click();
    await b.teks("Hak akses: Divisi Pendidikan").waitFor();
    for (const [modul, tingkat] of [["Event", "Full"], ["Dokumen", "Edit"]]) {
      await b.nampak(page.locator("div.flex.items-center.justify-between").filter({ has: page.locator("> span", { hasText: modul }) }).getByRole("combobox")).click();
      await page.locator("[cmdk-item]").filter({ hasText: tingkat }).first().click();
    }
    await foto("4-hak-akses", { mulai: b.teks("Hak akses: Divisi Pendidikan"), tandai: [b.tombol("Simpan Hak Akses")] });
    await b.tombol("Simpan Hak Akses").click();
    await b.teks("Event (Full)").waitFor();
    await foto("5-hasil", { tandai: [b.baris("Divisi Pendidikan")] });
  },
};
export default alur;
