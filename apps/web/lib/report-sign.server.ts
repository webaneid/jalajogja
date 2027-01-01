import "server-only";
// Tanda tangan digital Laporan Tahunan (docs/rencana-laporan-tahunan.md). Minta tanda tangan = penanda + tautan;
// laporan tetap bisa diubah sampai ada tanda tangan pertama, sesudah itu dokumen beku. Hanya akun anggota yang ditunjuk
// yang bisa menandatangani. Semua perubahan dikunci pada baris laporan.
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { createTenantDb, db, members, tenants, type ReportContent, type ReportSignRole, type TenantSchema } from "@jalajogja/db";
import { canEdit, getSuratScope, type TenantUserForPermission } from "@/lib/permissions";
import { isUuid } from "@/lib/activities";
import { loadReportOfficers, type ReportTenant } from "@/lib/report-data.server";
import { buildReportDocument } from "@/lib/report-pdf.server";
import { LETTERS_END, LETTERS_START, signatureSlot } from "@/lib/report-html";
import { buildVerifyUrl, generateQrDataUrl } from "@/lib/qr-code";
import { tenantQrColor } from "@/lib/qr-color.server";
import { publicUrl } from "@/lib/minio";

export const SIGN_ROLES = ["ketua", "sekretaris"] as const;
export const isReportSignRole = (v: unknown): v is ReportSignRole => SIGN_ROLES.includes(v as ReportSignRole);
export type ReportSignAccess = { tenant: ReportTenant; tenantUser: TenantUserForPermission & { id: string } };
type Report = { periodStart: string; periodEnd: string; content: ReportContent };
type Result<T = object> = ({ success: true } & T) | { success: false; error: string };
const fail = (error: string) => ({ success: false as const, error });
const DENIED = "Anda tidak berhak.";
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const expiry = () => new Date(Date.now() + DAYS_30);

type Tx = Parameters<Parameters<ReturnType<typeof createTenantDb>["db"]["transaction"]>[0]>[0];

/** Kunci baris laporan: finalkan, simpan isian, tanda tangan, dan buka kembali tidak saling menyalip. */
async function lockReport(tx: Tx, schema: TenantSchema, reportId: string) {
  const r = schema.annualReports;
  const [row] = await tx.select({ year: r.year, updatedAt: r.updatedAt }).from(r).where(eq(r.id, reportId)).for("update");
  return row ?? null;
}

/** Dipanggil di dalam transaksi: true = sudah ada tanda tangan (isian tidak boleh diubah). */
export async function isLocked(tx: Tx, schema: TenantSchema, reportId: string) {
  await lockReport(tx, schema, reportId);
  const s = schema.reportSignatures;
  const [row] = await tx.select({ id: s.id }).from(s).where(and(eq(s.reportId, reportId), isNotNull(s.signedAt))).limit(1);
  return !!row;
}

export async function isSigned(slug: string, reportId: string) {
  return (await getReportSignatures(slug, reportId)).some((s) => s.signedAt);
}

/**
 * Belum ada tanda tangan: susun ulang dokumen dari data terbaru, supaya yang dibaca dan ditandatangani selalu yang
 * terbaru. `finalizedAt` = versi dokumen. Mengembalikan updatedAt laporan yang dipakai (null = tidak disusun).
 */
export async function refreshDraft(slug: string, reportId: string): Promise<Date | null> {
  const sigs = await getReportSignatures(slug, reportId);
  const ketua = sigs.find((s) => s.role === "ketua"), sekretaris = sigs.find((s) => s.role === "sekretaris");
  if (!ketua || !sekretaris || sigs.some((s) => s.signedAt)) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const [[tenant], [report]] = await Promise.all([
    db.select({ id: tenants.id, name: tenants.name, tenantType: tenants.tenantType }).from(tenants).where(eq(tenants.slug, slug)).limit(1),
    tdb.select().from(schema.annualReports).where(eq(schema.annualReports.id, reportId)).limit(1),
  ]);
  if (!tenant || !report) return null;
  const doc = await buildReportDocument(slug, tenant, report, { showLetterList: true, signers: { ketua, sekretaris } });
  doc.html = await embedImages(slug, doc.html);

  await tdb.transaction(async (tx) => {
    const row = await lockReport(tx, schema, reportId);
    if (!row || row.updatedAt.getTime() !== report.updatedAt.getTime() || await isLocked(tx, schema, reportId)) return;
    const f = schema.reportFinals;
    const [now] = await tx.select({ html: f.html, paper: f.paper, filename: f.filename, summary: f.summary })
      .from(f).where(eq(f.reportId, reportId)).limit(1);
    if (!now || (now.summary && now.html === doc.html && now.paper === doc.paper && now.filename === doc.filename)) return;
    await tx.update(f).set({ ...doc, finalizedAt: new Date() }).where(eq(f.reportId, reportId));
  });
  return report.updatedAt;
}

export async function getFinal(slug: string, reportId: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const f = schema.reportFinals;
  const [row] = await tdb.select({ finalizedAt: f.finalizedAt, paper: f.paper, filename: f.filename })
    .from(f).where(eq(f.reportId, reportId)).limit(1);
  return row ?? null;
}

export async function getReportSignatures(slug: string, reportId: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  return tdb.select().from(schema.reportSignatures).where(eq(schema.reportSignatures.reportId, reportId));
}

/** Pengurus periode laporan yang bisa dipilih, plus pilihan bawaan per peran. */
export async function signerOptions(slug: string, _tenant: ReportTenant, report: Report) {
  const rows = await loadReportOfficers(createTenantDb(slug), report.periodStart, report.periodEnd);
  const people = rows.length
    ? await db.select({ id: members.id, name: members.name, userId: members.betterAuthUserId }).from(members)
        .where(inArray(members.id, rows.map((o) => o.memberId)))
    : [];
  const options = rows.map((o) => {
    const m = people.find((p) => p.id === o.memberId);
    return { id: o.id, memberId: o.memberId, name: m?.name ?? "-", position: o.position, hasAccount: !!m?.userId };
  });
  const holder = (word: string) =>
    (options.find((o) => new RegExp(`^${word}( umum)?$`, "i").test(o.position.trim()))
      ?? options.find((o) => o.position.toLowerCase().includes(word) && !/wakil/i.test(o.position)))?.id ?? "";
  return { options, ketua: holder("ketua"), sekretaris: holder("sekretaris") };
}

/** Logo, kop, dan gambar isian ikut dibekukan: berkas yang diganti/dihapus sesudahnya tidak mengubah dokumen. */
async function embedImages(slug: string, html: string) {
  const base = publicUrl(slug, "");
  const found = new Set<string>();
  for (const m of html.matchAll(/(?:src="|url\(['"]?)([^"')]+)/g)) if (m[1]!.startsWith(base)) found.add(m[1]!);
  for (const url of found) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      const type = res.headers.get("content-type") ?? "";
      const data = res.ok && type.startsWith("image/") ? Buffer.from(await res.arrayBuffer()) : null;
      if (data && data.length <= 8_000_000) html = html.replaceAll(url, `data:${type};base64,${data.toString("base64")}`);
    } catch { /* gambar tidak terambil: tetap berupa alamat */ }
  }
  return html;
}

export async function finalizeReport(
  slug: string, access: ReportSignAccess, reportId: string, chosen: Record<ReportSignRole, string>,
): Promise<Result> {
  if (!canEdit(access.tenantUser, "laporan") || !isUuid(reportId)) return fail(DENIED);
  // Dokumen beku memuat daftar surat: yang memfinalkan harus boleh melihatnya
  if (getSuratScope(access.tenantUser) !== "all") return fail("Memfinalkan butuh akses ke semua surat (Ketua atau Sekretaris).");
  const { db: tdb, schema } = createTenantDb(slug);
  const [report] = await tdb.select().from(schema.annualReports).where(eq(schema.annualReports.id, reportId)).limit(1);
  if (!report) return fail("Laporan tidak ditemukan.");

  const { options } = await signerOptions(slug, access.tenant, report);
  const ketua = options.find((o) => o.id === chosen?.ketua), sekretaris = options.find((o) => o.id === chosen?.sekretaris);
  if (!ketua || !sekretaris) return fail("Pilih Ketua dan Sekretaris dari pengurus periode laporan ini.");
  if (ketua.memberId === sekretaris.memberId) return fail("Ketua dan Sekretaris harus orang yang berbeda.");
  const signers = { ketua, sekretaris };

  const doc = await buildReportDocument(slug, access.tenant, report, { showLetterList: true, signers });
  doc.html = await embedImages(slug, doc.html);
  return tdb.transaction(async (tx) => {
    const row = await lockReport(tx, schema, reportId);
    if (!row || row.updatedAt.getTime() !== report.updatedAt.getTime()) return fail("Isian laporan baru saja berubah. Coba lagi.");
    const added = await tx.insert(schema.reportFinals).values({ reportId, ...doc, finalizedBy: access.tenantUser.id })
      .onConflictDoNothing().returning({ id: schema.reportFinals.reportId });
    if (!added.length) return fail("Tanda tangan sudah diminta.");
    await tx.insert(schema.reportSignatures).values(SIGN_ROLES.map((role) => ({
      reportId, role, memberId: signers[role].memberId, name: signers[role].name, position: signers[role].position,
      token: randomUUID(), tokenExpiresAt: expiry(),
    })));
    return { success: true as const };
  });
}

/** Cabut tanda tangan: penanda dan tautan tetap, laporan bisa diubah lagi; QR lama menjadi tidak valid. */
export async function revokeSignatures(slug: string, access: ReportSignAccess, reportId: string): Promise<Result> {
  if (!canEdit(access.tenantUser, "laporan") || !isUuid(reportId)) return fail(DENIED);
  const { db: tdb, schema } = createTenantDb(slug);
  await tdb.transaction(async (tx) => {
    await lockReport(tx, schema, reportId);
    await tx.update(schema.reportSignatures)
      .set({ signedAt: null, verificationHash: null, drawing: null, tokenExpiresAt: expiry() })
      .where(eq(schema.reportSignatures.reportId, reportId));
  });
  return { success: true };
}

/** Batalkan permintaan tanda tangan (mis. ganti penanda): dokumen dan tautan dihapus. */
export async function reopenReport(slug: string, access: ReportSignAccess, reportId: string): Promise<Result> {
  if (!canEdit(access.tenantUser, "laporan") || !isUuid(reportId)) return fail(DENIED);
  const { db: tdb, schema } = createTenantDb(slug);
  await tdb.transaction(async (tx) => {
    await lockReport(tx, schema, reportId);
    await tx.delete(schema.reportFinals).where(eq(schema.reportFinals.reportId, reportId));   // tanda tangan ikut (cascade)
  });
  return { success: true };
}

/** Tautan tanda tangan untuk disalin; diperbarui bila kedaluwarsa. */
export async function signLink(slug: string, access: ReportSignAccess, reportId: string, role: ReportSignRole): Promise<Result<{ path: string }>> {
  if (!canEdit(access.tenantUser, "laporan") || !isUuid(reportId) || !isReportSignRole(role)) return fail(DENIED);
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.reportSignatures;
  const where = and(eq(t.reportId, reportId), eq(t.role, role));
  let [sig] = await tdb.select({ token: t.token, expires: t.tokenExpiresAt, signedAt: t.signedAt }).from(t).where(where).limit(1);
  if (!sig) return fail("Tanda tangan belum diminta.");
  if (!sig.signedAt && sig.expires < new Date()) {
    [sig] = await tdb.update(t).set({ token: randomUUID(), tokenExpiresAt: expiry() }).where(and(where, isNull(t.signedAt)))
      .returning({ token: t.token, expires: t.tokenExpiresAt, signedAt: t.signedAt });
  }
  if (!sig) return fail("Keadaan tautan baru saja berubah. Muat ulang halaman.");
  return { success: true, path: `/${slug}/ttd-laporan/${sig.token}` };
}

/** Data di balik tautan; null = tidak berlaku. */
export async function signContext(slug: string, token: string) {
  if (!isUuid(token)) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const [sig] = await tdb.select().from(schema.reportSignatures).where(eq(schema.reportSignatures.token, token)).limit(1);
  if (!sig || (!sig.signedAt && sig.tokenExpiresAt < new Date())) return null;
  const final = await getFinal(slug, sig.reportId);
  const r = schema.annualReports;
  const [report] = await tdb.select({ year: r.year }).from(r).where(eq(r.id, sig.reportId)).limit(1);
  return final && report ? { sig, final, year: report.year } : null;
}

export async function isSigner(memberId: string, userId: string) {
  const [m] = await db.select({ userId: members.betterAuthUserId }).from(members).where(eq(members.id, memberId)).limit(1);
  return !!m?.userId && m.userId === userId;
}

/** Coretan dari kanvas: hanya PNG, diolah ulang di server. null = tanpa coretan, false = tidak sah. */
async function cleanDrawing(data: string | null) {
  if (!data) return null;
  const prefix = "data:image/png;base64,";
  if (typeof data !== "string" || !data.startsWith(prefix) || data.length > 1_000_000) return false;
  try {
    const image = sharp(Buffer.from(data.slice(prefix.length), "base64"), { limitInputPixels: 4_000_000 });
    if ((await image.metadata()).format !== "png") return false;
    const out = await image.resize({ width: 600, height: 240, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true }).toBuffer();
    return out.length <= 200_000 ? out.toString("base64") : false;
  } catch {
    return false;
  }
}

export async function signReport(slug: string, token: string, userId: string, version: string, drawing: string | null): Promise<Result> {
  const ctx = await signContext(slug, token);
  if (!ctx) return fail("Tautan tanda tangan tidak berlaku.");
  const { sig } = ctx;
  if (sig.signedAt) return fail("Sudah ditandatangani.");
  if (!(await isSigner(sig.memberId, userId))) return fail("Anda tidak berhak menandatangani laporan ini.");
  const image = await cleanDrawing(drawing);
  if (image === false) return fail("Coretan tidak bisa dibaca. Hapus lalu gambar ulang.");

  const builtFrom = await refreshDraft(slug, sig.reportId);   // data berubah = versi naik, ditolak di bawah
  const { db: tdb, schema } = createTenantDb(slug);
  const now = new Date();
  const hash = createHash("sha256").update(`${sig.id}:${sig.reportId}:${now.toISOString()}:${randomUUID()}`).digest("hex");
  return tdb.transaction(async (tx) => {
    const row = await lockReport(tx, schema, sig.reportId);
    const f = schema.reportFinals;
    const [final] = await tx.select({ at: f.finalizedAt }).from(f).where(eq(f.reportId, sig.reportId)).limit(1);
    if (!row || !final || final.at.toISOString() !== version || (builtFrom && row.updatedAt.getTime() !== builtFrom.getTime()))
      return fail("Dokumen berubah. Muat ulang dan baca kembali.");
    const t = schema.reportSignatures;
    const done = await tx.update(t).set({ signedAt: now, verificationHash: hash, drawing: image })
      .where(and(eq(t.id, sig.id), eq(t.token, token), isNull(t.signedAt))).returning({ id: t.id });
    return done.length ? { success: true as const } : fail("Tautan sudah tidak berlaku. Muat ulang halaman.");
  });
}

/** Dokumen beku siap cetak: kolom QR diisi; daftar surat dibuang bila pembaca tidak berhak. */
export async function finalDocument(slug: string, reportId: string, opts: { letters: boolean }) {
  const { db: tdb, schema } = createTenantDb(slug);
  const [final] = await tdb.select().from(schema.reportFinals).where(eq(schema.reportFinals.reportId, reportId)).limit(1);
  if (!final) return null;
  let html = final.html;
  // Semua pasangan penanda, bukan hanya yang pertama (rekap dan lampiran)
  if (!opts.letters) html = html.replace(new RegExp(`${LETTERS_START}[\\s\\S]*?${LETTERS_END}`, "g"), "");
  const color = await tenantQrColor(slug);
  for (const s of await getReportSignatures(slug, reportId)) {
    if (!s.signedAt || !s.verificationHash) continue;
    const qr = await generateQrDataUrl(buildVerifyUrl(slug, s.verificationHash), color);
    html = html.replace(signatureSlot(s.role), `<img class="ttd-qr" src="${qr}" alt="">`);
  }
  return { html, paper: final.paper, filename: final.filename };
}

/** Untuk halaman verifikasi publik. */
export async function findReportSignature(slug: string, hash: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const s = schema.reportSignatures, r = schema.annualReports, f = schema.reportFinals;
  const [row] = await tdb.select({
    name: s.name, position: s.position, signedAt: s.signedAt, drawing: s.drawing, year: r.year, reportId: r.id, summary: f.summary,
  }).from(s).innerJoin(r, eq(r.id, s.reportId)).innerJoin(f, eq(f.reportId, s.reportId))
    .where(and(eq(s.verificationHash, hash), isNotNull(s.signedAt))).limit(1)
    .catch(() => []);   // migration 0134/0136 belum jalan = tidak ditemukan
  return row ?? null;
}
