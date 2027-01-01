import { eq } from "drizzle-orm";
import { db, tenantApplications, user } from "@jalajogja/db";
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
    const email = emailNama("Ahmad Zulkifli");
    await db.update(user).set({ emailVerified: false }).where(eq(user.email, email));
    await ke("/");
    await foto("1-halaman-depan", { tandai: [b.tautan(/Daftar/)] });
    await ke("/masuk");
    await page.locator("#l-email").fill(email);
    await page.locator("#l-pass").fill(password);
    const masuk = page.locator("button[type=submit]");
    await foto("2-masuk", { tandai: [masuk] });
    await masuk.click();
    await page.waitForURL(/mulai$/);
    await page.waitForLoadState("networkidle");
    // Email belum terverifikasi: minta tautan, buka dari surat yang tertangkap di komputer ini
    await foto("8-kirim-tautan", { tandai: [b.tombol("Kirim tautan verifikasi")] });
    await b.tombol("Kirim tautan verifikasi").click();
    await b.teks("Tautan sudah dikirim").waitFor();
    const surat = await (await fetch("http://127.0.0.1:6231/pesan")).json() as { ke: string; isi: string }[];
    const tautan = surat.filter((s) => s.ke === email).at(-1)?.isi.match(/\/mulai\/verifikasi\?token=[\w-]+/)?.[0];
    if (!tautan) throw new Error("tautan verifikasi tidak ditemukan");
    await ke(tautan);
    await foto("9-verifikasi-email", { tandai: [b.tombol("Verifikasi email saya")] });
    await b.tombol("Verifikasi email saya").click();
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
