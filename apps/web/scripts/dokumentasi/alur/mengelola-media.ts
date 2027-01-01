import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { fotoContoh } from "../konten-contoh";

const alur: Alur = {
  peran: "divisi",
  async jalan({ page, hp, buka, foto }) {
    const b = bantu(page);
    await buka("/media");
    await foto("1-pustaka-media", { tandai: [b.tombol("Upload")] });
    await page.locator("input[type=file]").first().setInputFiles(await fotoContoh("Rapat Forum", "#7c3aed", 1200, 800));
    await b.teks("rapat-forum.png").waitFor({ timeout: 20000 }); await b.sepi();
    await foto("2-berhasil-diunggah");
    await b.teks("rapat-forum.png").click();
    await page.getByPlaceholder("Foto wisuda santri angkatan 2024").fill("Suasana rapat pengurus forum");
    await page.getByPlaceholder("Wisuda Santri 2024").fill("Rapat Forum");
    await page.waitForTimeout(1800);
    await foto("3-keterangan-gambar");
    if (hp) await page.locator("button").filter({ has: page.locator("svg.lucide-x") }).first().click();
    await b.nampak(page.locator("main div.group > div.absolute").first()).click();
    await foto("4-hapus", { tandai: [b.tombol("Hapus (1)")] });
  },
};
export default alur;
