import "server-only";
// Kirim laporan tahunan final ke IKPM Pusat (ADR-0017): yang disalin dokumen yang sama dengan yang ditandatangani.
import { and, eq } from "drizzle-orm";
import { createTenantDb, db, reportSubmissions, tenants, user, type SubmissionSigner } from "@jalajogja/db";
import { canEdit, getSuratScope, hasReadAccess } from "@/lib/permissions";
import { hasReportModule, isUuid } from "@/lib/activities";
import { notifyPusat } from "@/lib/notices.server";
import { finalDocument, getReportSignatures, SIGN_ROLES, type ReportSignAccess } from "@/lib/report-sign.server";

const fail = (error: string) => ({ success: false as const, error });

export async function hasPusat() {
  const [row] = await db.select({ id: tenants.id }).from(tenants)
    .where(and(eq(tenants.tenantType, "pusat"), eq(tenants.isActive, true))).limit(1);
  return !!row;
}

/** Tanda tangan lengkap (Ketua dan Sekretaris), atau null. */
async function signedBy(slug: string, reportId: string): Promise<SubmissionSigner[] | null> {
  const rows = await getReportSignatures(slug, reportId);
  const out = SIGN_ROLES.map((role) => rows.find((r) => r.role === role));
  if (out.some((r) => !r?.signedAt || !r.verificationHash)) return null;
  return out.map((r) => ({
    role: r!.role, name: r!.name, position: r!.position, signedAt: r!.signedAt!.toISOString(), hash: r!.verificationHash!,
  }));
}

const signature = (s: SubmissionSigner[]) => s.map((x) => x.hash).join(",");

/** null = laporan belum bisa dikirim (belum lengkap ditandatangani, atau belum ada tenant Pusat). */
export async function submissionState(slug: string, tenantId: string, reportId: string, year: number) {
  const signers = await signedBy(slug, reportId);
  if (!signers || !(await hasPusat())) return null;
  const t = reportSubmissions;
  const [sent] = await db.select({ sentAt: t.sentAt, signers: t.signers }).from(t)
    .where(and(eq(t.tenantId, tenantId), eq(t.year, year))).limit(1);
  return { sentAt: sent?.sentAt ?? null, changed: !!sent && signature(sent.signers) !== signature(signers) };
}

export async function submitReport(slug: string, access: ReportSignAccess & { userId: string }, reportId: string) {
  // Dokumen memuat daftar surat: pengirim harus boleh melihatnya (sama dengan memfinalkan)
  if (!canEdit(access.tenantUser, "laporan") || !hasReadAccess(access.tenantUser, "laporan") || !isUuid(reportId))
    return fail("Anda tidak berhak.");
  if (!hasReportModule(access.tenant.tenantType)) return fail("Anda tidak berhak.");
  if (getSuratScope(access.tenantUser) !== "all") return fail("Mengirim butuh akses ke semua surat (Ketua atau Sekretaris).");
  if (!(await hasPusat())) return fail("Dashboard IKPM Pusat belum tersedia.");

  const { db: tdb, schema } = createTenantDb(slug);
  const [report] = await tdb.select().from(schema.annualReports).where(eq(schema.annualReports.id, reportId)).limit(1);
  if (!report) return fail("Laporan tidak ditemukan.");
  const signers = await signedBy(slug, reportId);
  if (!signers) return fail("Laporan belum ditandatangani Ketua dan Sekretaris.");
  const doc = await finalDocument(slug, reportId, { letters: true });
  const after = await signedBy(slug, reportId);
  if (!doc || !after || signature(after) !== signature(signers)) return fail("Tanda tangan baru saja berubah. Muat ulang halaman.");

  const [sender] = await db.select({ name: user.name }).from(user).where(eq(user.id, access.userId)).limit(1);
  const values = {
    periodStart: report.periodStart, periodEnd: report.periodEnd, html: doc.html, paper: doc.paper, filename: doc.filename,
    signers, sentBy: sender?.name ?? "-", sentAt: new Date(),
  };
  await db.insert(reportSubmissions).values({ tenantId: access.tenant.id, year: report.year, ...values })
    .onConflictDoUpdate({ target: [reportSubmissions.tenantId, reportSubmissions.year], set: values });
  // Kabar ke Pusat; laporan sudah terkirim, jadi kegagalan di sini tidak membatalkannya
  await notifyPusat({
    source: `laporan:${access.tenant.id}:${report.year}`, senderTenantId: access.tenant.id, senderName: access.tenant.name,
    title: `${access.tenant.name} mengirim Laporan Tahunan ${report.year}`, body: `Dikirim oleh ${values.sentBy}.`,
    link: `laporan-diterima/${slug}`, module: "laporan",
  }).catch((err) => console.error("[notifyPusat]", (err as { code?: string })?.code));
  return { success: true as const };
}
