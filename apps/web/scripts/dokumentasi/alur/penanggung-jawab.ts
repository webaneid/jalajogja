import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await buka("/settings/notifications");
    const kotak = page.locator("form div.rounded-xl:visible").filter({ hasText: "Penanggung jawab cadangan" }).first();
    await kotak.getByRole("button", { name: /Tambah penerima/ }).click();
    await kotak.getByRole("switch").first().click();
    await kotak.locator("button[role=combobox], button[aria-haspopup=dialog]").nth(1).click();
    await page.locator("[cmdk-input]:visible").last().fill("Fauzan");
    await page.locator("[cmdk-item]:visible").filter({ hasText: "Fauzan Azhari" }).first().click();
    await foto("1-penerima-keuangan", { mulai: kotak });
    const simpan = page.locator("form").filter({ hasText: "Penanggung jawab cadangan" }).getByRole("button", { name: /^Simpan/ }).last();
    await foto("2-simpan", { mulai: page.locator("form div.rounded-xl:visible").last(), tandai: [simpan] });
    await simpan.click();
    await b.teks("Pengaturan penanggung jawab disimpan.").waitFor();
  },
};
export default alur;
