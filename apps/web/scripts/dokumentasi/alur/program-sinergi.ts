import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    await buka("/members/sinergi/program");
    await foto("1-program-baru", { tandai: [b.tautan("Program Baru")] });
    await b.tautan("Program Baru").click();
    await page.getByPlaceholder("Sinergi FORBIS dan Pesantren").fill("Belanja Seragam dan Konsumsi");
    await b.isian("Ringkasan").fill("Sekolah dan pesantren mencari usaha anggota untuk kebutuhan sehari-hari.");
    await foto("2-isi-program");
    await page.getByPlaceholder("Nama kategori").fill("Seragam");
    await b.tombol("Tambah kategori").click();
    await page.getByPlaceholder("Nama kategori").last().fill("Konsumsi");
    await foto("3-kategori", { mulai: page.getByText("Kategori kebutuhan"), tandai: [b.tombol("Tambah kategori")] });
    await page.getByRole("combobox").filter({ hasText: "Draft" }).last().click();
    await page.getByRole("option", { name: "Terbit" }).click();
    await foto("4-terbitkan", { tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click();
    await page.getByText("Link untuk disebar").waitFor();
    await samarkan(page.getByText("Link untuk disebar").getByRole("link"), "https://jalakarta.com/forum-contoh/belanja-seragam-dan-konsumsi");
    await foto("5-peserta", { mulai: page.getByText("Link untuk disebar"), tandai: [b.tombol("Isikan keikutsertaan anggota")] });
    await b.tombol("Isikan keikutsertaan anggota").click();
    await b.pilih("Cari nama anggota", "Ahmad");
    await b.pilih("Pilih kategori", "Seragam");
    await page.getByPlaceholder("Apa yang bisa Anda bantu").fill("Seragam sekolah, minimal 20 potong, selesai 14 hari.");
    await foto("6-ikutkan", { tandai: [b.tombol("Ikutkan")] });
    await b.tombol("Ikutkan").click();
    await b.baris("Konveksi Amanah").waitFor();
    await page.getByPlaceholder("Apa yang bisa Anda bantu").waitFor({ state: "hidden" });
    console.log("PESERTA:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(0, 900));
    await samarkan(page.getByText("Link untuk disebar").getByRole("link"), "https://jalakarta.com/forum-contoh/belanja-seragam-dan-konsumsi");
    await foto("7-peserta-tampil");
    await page.context().clearCookies(); // dilihat sebagai pengunjung
    await page.goto(new URL("/forum-contoh/belanja-seragam-dan-konsumsi", page.url()).href, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    console.log("PUBLIK:", (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 1200));
    await foto("8-halaman-program");
  },
};
export default alur;
