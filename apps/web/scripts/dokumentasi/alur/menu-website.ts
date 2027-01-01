import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, hp, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/pengaturan/menu");
    await foto("1-daftar-menu", { tandai: [b.tombol("Tambah Item Menu")] });
    await b.tombol("Tambah Item Menu").click();
    const label = page.getByPlaceholder("Label menu");
    await label.fill("Tentang Kami");
    await b.nampak(page.locator("button").filter({ hasText: "Pilih halaman atau ketik URL" })).click();
    await page.locator("[cmdk-input]:visible").last().fill("tentang");
    await page.locator("[cmdk-item]:visible").filter({ hasText: "Tentang Kami" }).first().click();
    await foto("2-isi-item-menu", { mulai: label });
    await foto("3-jadikan-submenu", { mulai: label, tandai: [b.tombol("Jadikan submenu")] });
    await b.tombol("Jadikan submenu").click();
    await foto("4-simpan-menu", { mulai: b.teks("/forum-contoh/campaign"), tandai: [b.tombol("Simpan menu")] });
    await b.tombol("Simpan menu").click(); await b.sepi();
    await page.context().clearCookies();
    await bukaPublik("/post");
    if (!hp) { await b.teks(/^Usaha$/).hover(); await page.waitForTimeout(600); }
    else { await b.nampak(page.getByText("Lainnya", { exact: true })).click(); await page.waitForTimeout(600); }
    await foto("5-hasilnya");
  },
};
export default alur;
