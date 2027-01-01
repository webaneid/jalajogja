import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "ketua",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    await buka("/pengurus");
    await foto("1-tambah-pengurus", { tandai: [b.tautan("Tambah Pengurus")] });
    await b.tautan("Tambah Pengurus").click();
    await b.pilih("Pilih anggota", "Maryam Salsabila");
    await page.getByPlaceholder("mis. Ketua Umum").fill("Koordinator");
    await b.pilih("Tanpa divisi", "Divisi Keanggotaan");
    await foto("2-isi-data");
    await page.getByText("0 — Koordinator").click();
    await foto("3-urutan-tanda-tangan", { mulai: page.getByText("Urutan Tampil") });
    await page.getByText("Aktifkan Akses Dashboard", { exact: true }).click();
    await b.tombol("Pilih role...").click();
    await b.tombol("Ikut Divisi").click();
    await foto("4-beri-akses", { mulai: page.getByText("Aktifkan Akses Dashboard", { exact: true }), tandai: [b.tombol("Tambah Pengurus & Beri Akses")] });
    await b.tombol("Tambah Pengurus & Beri Akses").click();
    await page.getByText("Pengurus tersimpan.").waitFor();
    console.log("UNDANGAN:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(-400));
    await samarkan(page.locator("div.truncate.font-mono"), "https://jalakarta.com/forum-contoh/invite?token=...");
    await foto("5-undangan", { tandai: [b.tombol("Salin link")] });
    await b.tombol("Selesai").click();
    await b.baris("Maryam Salsabila").waitFor();
    await foto("6-hasil", { mulai: b.teks("Divisi Keanggotaan"), tandai: [b.baris("Maryam Salsabila")] });
  },
};
export default alur;
