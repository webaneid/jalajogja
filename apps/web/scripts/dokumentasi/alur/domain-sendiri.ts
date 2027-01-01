import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  peran: "owner",
  async jalan({ page, buka, foto, samarkan }) {
    const b = bantu(page);
    await buka("/settings/domain");
    await foto("1-halaman-domain");
    await page.locator("#customDomain").fill("forumcontoh.test");
    await foto("2-isi-domain", { mulai: b.teks(/^Custom Domain$/), tandai: [b.tombol("Simpan")] });
    await b.tombol("Simpan").click(); await b.sepi();
    await b.teks("Langkah konfigurasi domain:").waitFor();
    await foto("3-petunjuk-dns", { mulai: b.teks(/^Custom Domain$/) });
  },
};
export default alur;
