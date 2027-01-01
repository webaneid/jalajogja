import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    await buka("/members?q=Ahmad");
    await b.nampak(page.locator("tbody, main ul").getByText("Ahmad Zulkifli")).click();
    await page.getByRole("heading", { level: 1, name: "Ahmad Zulkifli" }).waitFor();
    await b.tautan("Edit").click();
    const bagian = page.locator("section").filter({ hasText: "Aktifkan akun login" });
    await bagian.waitFor();
    await page.getByRole("button", { name: "Identitas" }).waitFor();
    await foto("1-aktifkan-akun", { tandai: [bagian] });
    await b.tombol("Kirim ke anggota").click();
    await page.waitForTimeout(2500);
    console.log("KIRIM:", await bagian.innerText());
    await b.tombol("Tampilkan kode").click();
    await bagian.getByText("Hanya tampil sekali").waitFor();
    const kode = (await bagian.locator("span.font-mono").innerText()).trim();
    const alamat = (await bagian.getByText("Alamat:").innerText()).replace("Alamat: ", "");
    console.log("BENTUK KODE:", kode.length);
    await samarkan(bagian.locator("span.font-mono"), "ABCD-EFGH".slice(0, kode.length));
    await samarkan(bagian.getByText("Alamat:"), "Alamat: https://jalakarta.com/forum-contoh/aktivasi?k=...");
    await foto("2-kode-tampil", { tandai: [bagian.getByText("Hanya tampil sekali").locator("..")] });

    // Sisi anggota
    await page.context().clearCookies();
    await page.goto(alamat, { waitUntil: "load" });
    await page.getByRole("heading", { name: "Aktivasi Akun" }).waitFor();
    await foto("3-halaman-aktivasi");
    await page.getByLabel("Kode aktivasi").fill(kode);
    await page.getByLabel("Password baru").fill("contoh-password-1");
    await page.getByLabel("Ulangi password").fill("contoh-password-1");
    await b.tombol("Simpan password").click();
    await page.getByText("Password sudah tersimpan").waitFor();
    await foto("4-berhasil");
  },
};
export default alur;
