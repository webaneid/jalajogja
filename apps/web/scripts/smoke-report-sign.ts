// Uji tanda tangan Laporan Tahunan (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-report-sign.ts
import { eq, inArray, sql } from "drizzle-orm";
import sharp from "sharp";
import { db, members, tenants, createTenantDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const lib = await import("@/lib/report-sign.server");

const SLUG = "pc-ikpm-jogjakarta", LAIN = "forcreator", YEAR = 1990;
const [t1] = await db.select().from(tenants).where(eq(tenants.slug, SLUG));
const { db: tdb, schema } = createTenantDb(SLUG);
const lain = createTenantDb(LAIN);
let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const [akun] = await tdb.select().from(schema.users).limit(1);
const users: string[] = [], memberIds: string[] = [], officerIds: string[] = [], termIds: string[] = [];
let reportId = "", lainOfficerId = "", suratId = "";

async function orang(nama: string, akunId: string | null) {
  if (akunId) {
    await db.execute(sql`insert into "user" (id, name, email, email_verified, created_at, updated_at)
      values (${akunId}, ${nama}, ${akunId + "@tes.local"}, true, now(), now())`);
    users.push(akunId);
  }
  const [m] = await db.insert(members).values({ name: `TES-TTD ${nama}`, betterAuthUserId: akunId }).returning({ id: members.id });
  memberIds.push(m!.id);
  return m!.id;
}

const acc = (role = "owner") => ({ tenant: t1!, tenantUser: { id: akun!.id, role, customRole: null } });
const png = async (w = 400, h = 160) => "data:image/png;base64," + (await sharp({
  create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.4 } },
}).png().toBuffer()).toString("base64");

try {
  const [term] = await tdb.insert(schema.officerTerms)
    .values({ name: "TES-TTD", startDate: `${YEAR}-01-01`, endDate: `${YEAR}-12-31`, status: "closed" }).returning({ id: schema.officerTerms.id });
  termIds.push(term!.id);
  const pengurus = async (memberId: string, position: string) => {
    const [o] = await tdb.insert(schema.officers)
      .values({ memberId, position, periodStart: `${YEAR}-01-01`, termId: term!.id }).returning({ id: schema.officers.id });
    officerIds.push(o!.id);
    return o!.id;
  };
  const ketua = await pengurus(await orang("Ketua", "tes-ttd-ketua"), "Ketua");
  const sekre = await pengurus(await orang("Sekretaris", "tes-ttd-sekre"), "Sekretaris");
  const tanpaAkun = await pengurus(await orang("Tanpa Akun", null), "Bendahara");
  const memberLain = await orang("Luar", null);
  const [ol] = await lain.db.insert(lain.schema.officers)
    .values({ memberId: memberLain, position: "Ketua", periodStart: `${YEAR}-01-01` }).returning({ id: lain.schema.officers.id });
  lainOfficerId = ol!.id;

  const [report] = await tdb.insert(schema.annualReports)
    .values({ year: YEAR, periodStart: `${YEAR}-01-01`, periodEnd: `${YEAR}-12-31`, content: { fields: { "fin.saldoAwal": "5000000" } } }).returning();
  reportId = report!.id;

  const [surat] = await tdb.insert(schema.letters).values({
    type: "outgoing", status: "sent", subject: "TES-TTD perihal", letterDate: `${YEAR}-03-01`, recipient: "TES-LAWAN-SURAT-RAHASIA", sender: "TES-TTD",
    createdBy: akun!.id,
  }).returning({ id: schema.letters.id });
  suratId = surat!.id;

  const opts = await lib.signerOptions(SLUG, t1!, report!);
  cek("pilihan bawaan Ketua dan Sekretaris", opts.ketua === ketua && opts.sekretaris === sekre);

  const pilih = { ketua, sekretaris: sekre };
  cek("finalkan tanpa izin ubah ditolak", !(await lib.finalizeReport(SLUG, acc("tidak-ada"), reportId, pilih)).success);
  cek("pengurus tenant lain ditolak", !(await lib.finalizeReport(SLUG, acc(), reportId, { ...pilih, ketua: lainOfficerId })).success);
  cek("penanda tangan sama ditolak", !(await lib.finalizeReport(SLUG, acc(), reportId, { ketua, sekretaris: ketua })).success);
  cek("pengurus tanpa akun boleh dipilih tetapi tidak bisa tanda tangan", opts.options.some((o) => o.id === tanpaAkun && !o.hasAccount));
  cek("finalkan", (await lib.finalizeReport(SLUG, acc(), reportId, pilih)).success);
  cek("tidak bisa finalkan dua kali", !(await lib.finalizeReport(SLUG, acc(), reportId, pilih)).success);
  cek("belum ditandatangani: isian tidak terkunci", !(await tdb.transaction((tx) => lib.isLocked(tx, schema, reportId))));

  const sebelum = await lib.finalDocument(SLUG, reportId, { letters: true });
  cek("dokumen beku tersedia", !!sebelum?.html.includes("TES-TTD Ketua"));
  const tanpaSurat = await lib.finalDocument(SLUG, reportId, { letters: false });
  cek("yang berhak melihat nama lawan surat", !!sebelum?.html.includes("TES-LAWAN-SURAT-RAHASIA"));
  cek("daftar surat dibuang untuk yang tidak berhak", !!tanpaSurat && !tanpaSurat.html.includes("LAMPIRAN DAFTAR SURAT"));
  cek("nama lawan surat tidak bocor di rekap", !!tanpaSurat && !tanpaSurat.html.includes("TES-LAWAN-SURAT-RAHASIA"));

  cek("salin tautan tanpa izin ditolak", !(await lib.signLink(SLUG, acc("tidak-ada"), reportId, "ketua")).success);
  const link = await lib.signLink(SLUG, acc(), reportId, "ketua");
  const token = link.success ? link.path.split("/").pop()! : "";
  cek("tautan tanda tangan ketua", !!token);
  const ctx = await lib.signContext(SLUG, token);
  const versi = ctx!.final.finalizedAt.toISOString();
  cek("akun lain ditolak", !(await lib.signReport(SLUG, token, "tes-ttd-sekre", versi, null)).success);
  cek("coretan bukan PNG ditolak", !(await lib.signReport(SLUG, token, "tes-ttd-ketua", versi, "data:image/svg+xml;base64,PHN2Zz4=")).success);
  cek("coretan rusak ditolak", !(await lib.signReport(SLUG, token, "tes-ttd-ketua", versi, "data:image/png;base64,aGFsbw==")).success);
  cek("versi lama ditolak", !(await lib.signReport(SLUG, token, "tes-ttd-ketua", "2000-01-01T00:00:00.000Z", null)).success);
  cek("ketua menandatangani dengan coretan", (await lib.signReport(SLUG, token, "tes-ttd-ketua", versi, await png(1600, 700))).success);
  cek("tidak bisa dua kali", !(await lib.signReport(SLUG, token, "tes-ttd-ketua", versi, null)).success);

  cek("sudah ditandatangani: isian terkunci", await tdb.transaction((tx) => lib.isLocked(tx, schema, reportId)));
  const [sig] = await tdb.select().from(schema.reportSignatures).where(eq(schema.reportSignatures.token, token));
  cek("coretan diolah ulang dan kecil", !!sig?.drawing && sig.drawing.length < 280_000);
  const found = await lib.findReportSignature(SLUG, sig!.verificationHash!);
  cek("verifikasi menemukan", found?.year === YEAR && found.name === "TES-TTD Ketua");
  cek("ringkasan keuangan dibekukan", !!found?.summary?.filled && found.summary.closing === 5_000_000 && found.reportId === reportId);
  cek("angka ringkasan sama dengan di dokumen", !!sebelum?.html.includes("Saldo akhir periode pelaporan sebesar Rp"));
  cek("hash tidak berlaku di tenant lain", !(await lib.findReportSignature(LAIN, sig!.verificationHash!)));
  const sesudah = await lib.finalDocument(SLUG, reportId, { letters: true });
  cek("QR tercetak, coretan tidak", !!sesudah?.html.includes('class="ttd-qr"') && !sesudah.html.includes(sig!.drawing!.slice(0, 80)));

  cek("cabut tanpa izin ditolak", !(await lib.revokeSignatures(SLUG, acc("tidak-ada"), reportId)).success);
  cek("cabut tanda tangan", (await lib.revokeSignatures(SLUG, acc(), reportId)).success);
  cek("QR lama tidak berlaku", !(await lib.findReportSignature(SLUG, sig!.verificationHash!)));
  cek("sesudah dicabut isian terbuka", !(await tdb.transaction((tx) => lib.isLocked(tx, schema, reportId))));
  const lama = (await lib.signContext(SLUG, token))!.final.finalizedAt.toISOString();
  await tdb.update(schema.annualReports).set({ content: { fields: { "fin.saldoAwal": "7000000" } }, updatedAt: new Date() })
    .where(eq(schema.annualReports.id, reportId));
  cek("diubah sesudah dibaca: tanda tangan versi lama ditolak", !(await lib.signReport(SLUG, token, "tes-ttd-ketua", lama, null)).success);
  const baru = (await lib.signContext(SLUG, token))!.final.finalizedAt.toISOString();
  cek("dokumen ikut perubahan", baru !== lama && !!(await lib.finalDocument(SLUG, reportId, { letters: true }))?.html.includes("7.000.000"));
  cek("tautan yang sama bisa menandatangani versi baru", (await lib.signReport(SLUG, token, "tes-ttd-ketua", baru, null)).success);
  const [ulang] = await tdb.select().from(schema.reportSignatures).where(eq(schema.reportSignatures.token, token));
  cek("ringkasan versi baru", (await lib.findReportSignature(SLUG, ulang!.verificationHash!))?.summary?.closing === 7_000_000);

  cek("buka kembali tanpa izin ditolak", !(await lib.reopenReport(SLUG, acc("tidak-ada"), reportId)).success);
  cek("buka kembali", (await lib.reopenReport(SLUG, acc(), reportId)).success);
  cek("hash tidak valid lagi", !(await lib.findReportSignature(SLUG, sig!.verificationHash!)));
  cek("tautan mati", !(await lib.signContext(SLUG, token)));
  cek("isian terbuka lagi", !(await tdb.transaction((tx) => lib.isLocked(tx, schema, reportId))));
} finally {
  if (suratId) await tdb.delete(schema.letters).where(eq(schema.letters.id, suratId));
  if (reportId) await tdb.delete(schema.annualReports).where(eq(schema.annualReports.id, reportId));
  if (lainOfficerId) await lain.db.delete(lain.schema.officers).where(eq(lain.schema.officers.id, lainOfficerId));
  if (officerIds.length) await tdb.delete(schema.officers).where(inArray(schema.officers.id, officerIds));
  if (termIds.length) await tdb.delete(schema.officerTerms).where(inArray(schema.officerTerms.id, termIds));
  if (memberIds.length) await db.delete(members).where(inArray(members.id, memberIds));
  for (const id of users) await db.execute(sql`delete from "user" where id = ${id}`);
}
console.log(gagal ? `${gagal} GAGAL` : "Semua lulus");
process.exit(gagal ? 1 : 0);
