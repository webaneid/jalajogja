import { eq } from "drizzle-orm";
import { db, tenantApplications } from "@jalajogja/db";
import type { Alur } from "../ambil-gambar";
import { bantu } from "../bantu";
import { emailNama } from "../organisasi-contoh";

const A = "http://localhost:6230";

const alur: Alur = {
  anggota: "Ahmad Zulkifli",
  async jalan({ page, password, foto }) {
    const b = bantu(page);
    const ke = async (p: string) => { await page.goto(A + p); await page.waitForLoadState("networkidle"); };
    await page.context().clearCookies();
    await ke("/");
    await foto("1-halaman-depan", { tandai: [b.tautan(/Daftar/)] });
    await ke("/masuk");
    await page.locator("#l-email").fill(emailNama("Ahmad Zulkifli"));
    await page.locator("#l-pass").fill(password);
    const masuk = page.locator("button[type=submit]");
    await foto("2-masuk", { tandai: [masuk] });
    await masuk.click();
    await page.waitForURL(/mulai$/);
    await page.waitForLoadState("networkidle");
    await foto("3-akun-saya", { tandai: [b.tautan("Isi formulir")] });
    await b.tautan("Isi formulir").click();
    await page.waitForURL(/pengajuan$/);
    await page.waitForLoadState("networkidle");
    await b.pilih("Pilih jenis", "Forum");
    const isi = (label: string) => page.locator("div.space-y-1\\.5").filter({ has: page.locator("> label", { hasText: label }) }).last().locator("input");
    await isi("Nama organisasi").fill("Forum Petani Nusantara");
    await page.getByPlaceholder("forbis-jogja").fill("forum-petani");
    await page.getByPlaceholder("Ketua / Sekretaris").fill("Ketua");
    await foto("4-isi-formulir");
    const kirim = b.tombol("Kirim pengajuan");
    await page.locator("input[type=checkbox]").check();
    await foto("5-kirim-pengajuan", { mulai: b.teks(/^SK dari PP IKPM/), tandai: [kirim] });
    await kirim.click();
    await page.waitForURL(/mulai$/);
    await b.teks("Menunggu pemeriksaan").waitFor();
    await foto("6-menunggu");
    await db.update(tenantApplications).set({ status: "perbaikan", reviewNote: "Mohon lampirkan SK atau surat keterangan dari pengurus." }).where(eq(tenantApplications.slug, "forum-petani"));
    await page.reload(); await page.waitForLoadState("networkidle");
    await foto("7-perlu-diperbaiki", { tandai: [b.tautan("Perbaiki")] });
  },
};
export default alur;
