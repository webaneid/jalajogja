import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiWebsite } from "../website-contoh";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, bukaPublik, foto }) {
    const b = bantu(page);
    await isiWebsite();
    await buka("/website/pengaturan");
    await foto("1-tab-tampilan", { tandai: [b.tautan("Tampilan")] });
    await b.teks(/^Klasik$/).click();
    await foto("2-pilih-header", { mulai: b.teks("Header dan footer"), tandai: [b.teks(/^Klasik$/).locator("xpath=ancestor::button[1]")] });
    await b.teks(/^Terang$/).click();
    const simpan = b.tombol("Simpan desain");
    await foto("3-pilih-footer", { mulai: b.teks("Footer (bagian bawah)"), tandai: [simpan] });
    await simpan.click(); await b.sepi();
    await foto("4-alamat-artikel", { mulai: b.teks("Alamat artikel") });
    await page.context().clearCookies();
    await bukaPublik("/post");
    await foto("5-hasilnya");
  },
};
export default alur;
