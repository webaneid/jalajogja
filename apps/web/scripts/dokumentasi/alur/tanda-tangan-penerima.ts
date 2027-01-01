import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { isiKerja } from "../kerja-contoh";
import { createTenantDb } from "@jalajogja/db";
import { SLUG } from "../organisasi-contoh";
import { suratContoh } from "../surat-contoh";

const alur: Alur = {
  peran: "sekretaris",
  async jalan({ page, buka, foto }) {
    const b = bantu(page);
    await isiKerja();
    const { kesediaan } = await suratContoh();
    const { db, schema } = createTenantDb(SLUG);
    await db.delete(schema.letterConsents);
    await buka("/letters/keluar/new");
    await page.waitForTimeout(1500);
    await b.teks(/Variabel penerima/).click();
    await foto("1-tanda-penerima", { mulai: b.teks(/Variabel penerima/) });
    await b.nampak(page.locator("[contenteditable=true]")).click();
    await page.keyboard.type("Saya menyatakan kesediaan menjadi panitia Silaturahmi Nasional 2027.");
    await page.keyboard.press("Enter");
    await page.keyboard.type("{{ttd.penerima}}");
    await page.waitForTimeout(1200);
    await foto("2-di-isi-surat", { mulai: b.teks(/^Isi Surat$/) });
    await buka(`/letters/keluar/${kesediaan}`);
    await page.evaluate(() => document.querySelectorAll("img").forEach((g) => { if (g.src.startsWith("data:")) g.style.filter = "blur(5px)"; }));
    await foto("3-tombol", { tandai: [b.tautan("Tanda Tangan Penerima")] });
    await b.tautan("Tanda Tangan Penerima").click();
    await page.waitForURL(/kesediaan$/);
    await foto("4-buat-tautan", { tandai: [b.tombol("Buat tautan")] });
    await b.tombol("Buat tautan").click();
    await b.tombol("Salin tautan").waitFor();
    await foto("5-bagikan", { tandai: [b.tombol("Salin tautan")] });
  },
};
export default alur;
