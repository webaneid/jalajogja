import { and, eq, inArray } from "drizzle-orm";
import { db, members, tenants, user } from "@jalajogja/db";
import { requestChange } from "@/lib/member-change.server";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { emailPengurus } from "../organisasi-contoh";

const alur: Alur = {
  anggota: "Umar Hidayat",
  async jalan({ page, hp, bukaPublik, foto }) {
    const b = bantu(page);
    const [m] = await db.select({ id: members.id }).from(members).where(eq(members.stambukNumber, "99012"));
    const [t] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, "forum-contoh"));
    const [s] = await db.select({ id: user.id }).from(user).where(eq(user.email, emailPengurus("sekretaris")));
    await requestChange({ slug: "forum-contoh", tenantId: t!.id, memberId: m!.id, actorUserId: s!.id, incoming: { birthDate: "1980-02-24", phone: "+6281200000099" } });
    await bukaPublik(hp ? "/akun/lengkapi" : "/akun"); // di HP, pemberitahuan di Beranda tertutup kartu anggota
    await page.waitForTimeout(800);
    const menu = b.nampak(page.locator("main a[href$='/akun/persetujuan'], aside a[href$='/akun/persetujuan']"));
    await foto("1-pemberitahuan", { tandai: [menu] });
    await menu.click();
    await b.nampak(page.getByRole("heading", { name: "Persetujuan Perubahan Data" })).waitFor();
    await foto("2-periksa", { tandai: [b.tombol("Setujui"), b.tombol("Tolak")] });
    await b.tombol("Setujui").click();
    await b.teks("Tidak ada yang menunggu persetujuan.").waitFor();
    const [x] = await db.select({ lahir: members.birthDate }).from(members).where(and(eq(members.id, m!.id), inArray(members.stambukNumber, ["99012"])));
  },
};
export default alur;
