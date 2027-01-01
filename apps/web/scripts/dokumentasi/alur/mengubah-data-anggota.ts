import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    const isian = (label: string) => page.locator("div.flex.flex-col", { has: page.locator("> label", { hasText: label }) }).last().locator("input, select").first();
    const bukaDetail = async (nama: string) => {
      await buka(`/members?q=${nama.split(" ")[0]}`);
      await b.nampak(page.locator("tbody, main ul").getByText(nama)).click();
      await page.getByRole("heading", { level: 1, name: nama }).waitFor();
    };
    await bukaDetail("Dewi Lestari");
    await foto("1-detail", { tandai: [b.tautan("Edit")] });
    await b.tautan("Edit").click();
    await b.tombol("Kontak & Alamat").waitFor();
    await foto("2-tab", { tandai: [b.tombol("Kontak & Alamat")] });
    await b.tombol("Kontak & Alamat").click();
    await isian("Nomor HP").fill("81200000555");
    await isian("Alamat Detail").fill("Jl. Contoh No. 7");
    const simpan = page.getByRole("button", { name: /^Simpan/ }).last();
    await foto("3-simpan", { tandai: [simpan] });
    await simpan.click();
    await page.waitForTimeout(2500);
    console.log("SESUDAH SIMPAN:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(0, 900));
    await bukaDetail("Dewi Lestari");
    await foto("4-hasil");

    // Anggota yang sudah punya akun: perubahan data penting menunggu persetujuannya
    await bukaDetail("Nur Aisyah");
    await b.tautan("Edit").click();
    await b.tombol("Kontak & Alamat").click();
    await isian("Nomor HP").fill("81200000556");
    await page.getByRole("button", { name: /^Simpan/ }).first().click();
    await page.waitForTimeout(2500);
    console.log("SESUDAH SIMPAN AKUN:", (await page.locator("main").last().innerText()).replace(/\s+/g, " ").slice(0, 400));
    await buka(`/members?q=Aisyah`);
    await b.nampak(page.locator("tbody, main ul").getByText("Nur Aisyah")).click();
    await page.getByText("Menunggu persetujuan anggota").waitFor();
    await samarkan(page.locator("div.truncate.font-mono"), "https://jalakarta.com/forum-contoh/akun/persetujuan");
    await foto("5-menunggu-persetujuan", { tandai: [page.getByText("Menunggu persetujuan anggota").locator("xpath=ancestor::div[1]")] });
  },
};
export default alur;
