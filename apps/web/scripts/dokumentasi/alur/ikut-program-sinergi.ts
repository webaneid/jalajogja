import { eq, sql } from "drizzle-orm";
import { db, memberBusinesses, members, sinergiProgramCategories, sinergiPrograms, tenants } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    // Program yang sudah terbit, dan Umar sebagai pemilik Konveksi Amanah
    await db.update(memberBusinesses).set({ memberId: sql`(SELECT id FROM ${members} WHERE stambuk_number = '99012')` }).where(eq(memberBusinesses.name, "Konveksi Amanah"));
    const [p] = await db.insert(sinergiPrograms).values({
      tenantId: sql`(SELECT id FROM ${tenants} WHERE slug = 'forum-contoh')`, slug: "belanja-seragam-dan-konsumsi", title: "Belanja Seragam dan Konsumsi",
      excerpt: "Sekolah dan pesantren mencari usaha anggota untuk kebutuhan sehari-hari.", status: "published", publishedAt: new Date(),
    } as never).returning({ id: sinergiPrograms.id });
    await db.insert(sinergiProgramCategories).values([{ programId: p!.id, name: "Seragam", sort: 0 }, { programId: p!.id, name: "Konsumsi", sort: 1 }]);
    await bukaPublik("/akun/sinergi/program");
    const ikut = b.tombol("Ikut program ini");
    await foto("1-ikut", { tandai: [ikut] });
    await ikut.click();
    await page.waitForTimeout(500);
    await b.pilih("Pilih kategori", "Seragam");
    await b.nampak(page.getByPlaceholder(/Apa yang bisa Anda bantu/)).fill("Seragam sekolah, minimal 20 potong, selesai 14 hari.");
    await b.nampak(page.locator("main label").filter({ hasText: "boleh dihubungi" }).locator("input, button[role=checkbox]")).click();
    await foto("2-form", { tandai: [b.tombol("Kirim")] });
    await b.tombol("Kirim").click();
    await page.waitForTimeout(2000);
    await foto("3-terkirim");
  },
};
export default alur;
