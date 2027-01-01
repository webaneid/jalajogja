import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/pengurus/periode");
    await page.locator("input[type=number]").fill("2014");
    await foto("1-tahun-berdiri", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.getByText("Tahun berdiri disimpan.").waitFor();
    await buka("/pengurus/periode");
    const lama = b.baris("Periode 2023–2025").getByRole("link", { name: "Pengurus" });
    await foto("2-periode-lama", { tandai: [lama] });
    await lama.click();
    await b.tombol("Tambah Nama").waitFor();
    await foto("3-tambah-nama", { tandai: [b.tombol("Tambah Nama")] });
    await b.tombol("Tambah Nama").click();
    await page.locator("form input[maxlength='150']").first().fill("Zainuddin Ahmad");
    await page.getByPlaceholder("mis. Ketua Umum").fill("Ketua Umum");
    await foto("4-isi-nama", { mulai: page.getByText("Pengurus lama (nama saja)"), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await b.baris("Zainuddin Ahmad").waitFor();
    await page.context().clearCookies(); // dilihat sebagai pengunjung
    await page.goto(new URL("/forum-contoh/susunan-pengurus/sejarah", page.url()).href, { waitUntil: "load" });
    await page.waitForTimeout(1000);
    console.log("SEJARAH:", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 700));
    await foto("5-halaman-sejarah");
  },
};
export default alur;
