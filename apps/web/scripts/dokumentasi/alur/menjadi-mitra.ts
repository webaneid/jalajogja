import { eq, sql } from "drizzle-orm";
import { db, memberBusinesses, members } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    await db.update(memberBusinesses).set({ memberId: sql`(SELECT id FROM ${members} WHERE stambuk_number = '99012')` }).where(eq(memberBusinesses.name, "Konveksi Amanah"));
    await bukaPublik("/akun/mitra");
    await page.waitForTimeout(1200);
    const daftar = b.nampak(page.locator("main a[href$='/akun/mitra/apply']"));
    await foto("1-daftar", { tandai: [daftar] });
    await daftar.click();
    await b.teks("Pilih Usaha yang Didaftarkan").waitFor();
    await b.nampak(page.locator("main label").filter({ hasText: "Konveksi Amanah" })).click();
    const kota = b.nampak(page.locator("main input[placeholder*=ota], main button[role=combobox]"));
    await kota.fill("Condong Catur").catch(async () => { await kota.click(); await page.locator("[cmdk-input]:visible").last().fill("Condong Catur"); });
    await page.waitForTimeout(1500);
    await b.nampak(page.locator("main li, main button, [cmdk-item]").filter({ hasText: /CONDONG CATUR/i })).click();
    await b.nampak(page.locator("main textarea")).fill("Menjual seragam dan jaket untuk sekolah.");
    const ajukan = b.nampak(page.locator("main button").filter({ hasText: /Ajukan|Kirim|Daftar/ }));
    await foto("2-isi-pengajuan", { tandai: [ajukan] });
    await ajukan.click();
    await page.waitForTimeout(2500);
    await foto("3-menunggu");
  },
};
export default alur;
