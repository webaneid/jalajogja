import { and, eq, sql } from "drizzle-orm";
import { db, members, tenantMemberships, tenants } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, bukaPublik, foto }) {
    const b = bantu(page);
    // Umar dibuat belum bergabung
    const [m] = await db.select({ id: members.id }).from(members).where(eq(members.stambukNumber, "99012"));
    await db.delete(tenantMemberships).where(and(eq(tenantMemberships.memberId, m!.id), eq(tenantMemberships.tenantId, sql`(SELECT id FROM ${tenants} WHERE slug = 'forum-contoh')`)));
    await bukaPublik("/akun");
    await page.waitForTimeout(1200);
    const popup = page.getByRole("dialog");
    await popup.waitFor();
    await foto("1-belum-bergabung", { tandai: [b.nampak(popup.getByText("Lanjut Gabung"))] });
    await foto("4-tidak-mau", { tandai: [popup.getByRole("button", { name: "Tidak mau gabung" })] });
    await popup.getByRole("button", { name: "Tidak mau gabung" }).click();
    await popup.waitFor({ state: "detached" });
    // Kartu di halaman baru berganti setelah dimuat ulang
    await bukaPublik("/akun");
    await b.teks(/Anda memilih tidak bergabung dengan/).waitFor();
    await foto("5-berubah-pikiran", { tandai: [b.nampak(page.locator("main a, main button").filter({ hasText: "Saya mau gabung" }))] });
    await b.nampak(page.locator("main a, main button").filter({ hasText: "Saya mau gabung" })).click();
    await page.waitForURL(/gabung$/);
    await page.waitForLoadState("networkidle");
    const gabung = b.nampak(page.getByRole("button", { name: "Ya, Saya Ingin Bergabung" }));
    await b.nampak(page.locator("#agree-desktop, #agree-mobile, input[type=checkbox], button[role=checkbox]")).click();
    await foto("2-gabung", { tandai: [gabung] });
    await gabung.click();
    await page.getByText(/menunggu persetujuan pengurus|anggota resmi/).first().waitFor();
    await foto("3-terkirim");
  },
};
export default alur;
