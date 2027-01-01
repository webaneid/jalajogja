import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await bukaPublik("/akun/alamat");
    const tambah = b.nampak(page.locator("main").getByRole("button", { name: /Tambah/ }));
    await foto("1-tambah", { tandai: [tambah] });
    await tambah.click();
    const d = page.getByRole("dialog");
    await d.getByPlaceholder(/mis. Rumah/).fill("Rumah");
    await d.locator("input").nth(1).fill("Umar Hidayat");
    await d.locator("input[type=tel]").fill("81200000012");
    await d.getByPlaceholder(/Ketik nama kelurahan/).fill("Condong Catur");
    const pilihan = d.getByRole("button", { name: /CONDONG CATUR/i }).or(d.locator("li").filter({ hasText: /CONDONG CATUR/i })).first();
    await pilihan.waitFor();
    await foto("2-lokasi", { tandai: [pilihan] });
    await pilihan.click();
    await d.locator("textarea").fill("Jl. Contoh No. 12, RT 01 RW 02, rumah pagar hijau");
    await d.getByText("Jadikan alamat utama").hover();
    await page.waitForTimeout(500);
    await d.getByRole("heading").click();
    await page.waitForTimeout(400);
    await foto("3-simpan", { tandai: [d.getByRole("button", { name: "Simpan" })] });
    await d.getByRole("button", { name: "Simpan" }).click();
    await d.waitFor({ state: "hidden" });
    await foto("4-tersimpan");
  },
};
export default alur;
