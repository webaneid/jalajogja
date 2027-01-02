"use server";

// Laporan Tahunan: laporan per tahun, kegiatan, rapat. Izin: modul "laporan" (edit = isi/ubah, full = hapus).
import { eq, inArray, like, and, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createTenantDb, type ReportCover, type ReportFinance, type ReportPlanRow, type ReportSignRole } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canDelete, canEdit } from "@/lib/permissions";
import { cleanPatch, isDate } from "@/lib/report-patch";
import { hasReportModule, isUuid, parseActivity, type ActivityInput } from "@/lib/activities";
import { finalizeReport, isLocked, reopenReport, revokeSignatures, signLink } from "@/lib/report-sign.server";
import { submitReport } from "@/lib/report-submit.server";

const DENIED = { success: false as const, error: "Akses ditolak." };

async function gate(slug: string, check: typeof canEdit) {
  const access = await getTenantAccess(slug);
  if (!access || !hasReportModule(access.tenant.tenantType) || !check(access.tenantUser, "laporan")) return null;
  return access;
}

export async function saveActivityAction(slug: string, id: string | null, input: ActivityInput) {
  const access = await gate(slug, canEdit);
  if (!access || (id !== null && !isUuid(id))) return DENIED;
  const parsed = parseActivity(input);
  if (!parsed.ok) return { success: false as const, error: parsed.error };

  const { db, schema } = createTenantDb(slug);
  const t = schema.activities;
  const values = { ...parsed.values };

  // Hanya gambar yang benar-benar ada di media tenant ini, urutan pilihan dipertahankan
  if (values.photoIds.length) {
    const found = await db.select({ id: schema.media.id }).from(schema.media)
      .where(and(inArray(schema.media.id, values.photoIds), like(schema.media.mimeType, "image/%")));
    const ok = new Set(found.map((m) => m.id));
    values.photoIds = values.photoIds.filter((p) => ok.has(p));
  }

  try {
    let savedId = id;
    if (id) {
      // Kegiatan dari Event: identitasnya mengikuti event, di sini hanya capaian, cerita, foto, jumlah
      const [old] = await db.select().from(t).where(eq(t.id, id)).limit(1);
      if (old?.detail.eventId) {
        const { eventId, expected = "", audienceCustom = "" } = old.detail;
        Object.assign(values, {
          kind: old.kind, program: old.program, title: old.title, startDate: old.startDate, endDate: old.endDate,
          location: old.location, audience: old.audience, detail: { ...values.detail, eventId, expected, audienceCustom },
        });
      }
      // Pelaksanaan program kerja milik divisinya, rapat bernotula milik Notulensi: diubah lewat modulnya
      const rows = await db.update(t).set({ ...values, updatedAt: new Date() })
        .where(and(eq(t.id, id), isNull(t.workProgramId), isNull(t.minutesId))).returning({ id: t.id });
      if (!rows.length) return { success: false as const, error: "Data tidak ditemukan, atau harus diubah lewat Program Kerja / Notulensi." };
    } else {
      const [row] = await db.insert(t).values({ ...values, createdBy: access.tenantUser.id }).returning({ id: t.id });
      savedId = row!.id;
    }
    revalidatePath(`/app/${slug}/laporan`, "layout");
    return { success: true as const, id: savedId! };
  } catch (err) {
    console.error("[saveActivityAction]", err);
    return { success: false as const, error: "Gagal menyimpan." };
  }
}

export async function deleteActivityAction(slug: string, id: string) {
  const access = await gate(slug, canDelete);
  if (!access || !isUuid(id)) return DENIED;
  const { db, schema } = createTenantDb(slug);
  const removed = await db.delete(schema.activities)
    .where(and(eq(schema.activities.id, id), isNull(schema.activities.workProgramId), isNull(schema.activities.minutesId))).returning({ id: schema.activities.id });
  if (!removed.length) return { success: false as const, error: "Data ini dihapus lewat Program Kerja atau Notulensi." };
  revalidatePath(`/app/${slug}/laporan`, "layout");
  return { success: true as const };
}

// ── Laporan per tahun ────────────────────────────────────────────────────────

export async function createReportAction(slug: string, data: { year: string; periodStart: string; periodEnd: string }) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  const year = Number(data?.year);
  if (!Number.isInteger(year) || year < 1990 || year > 2100) return { success: false as const, error: "Tahun tidak valid." };
  const { periodStart, periodEnd } = data;
  if (!isDate(periodStart) || !isDate(periodEnd) || periodEnd < periodStart)
    return { success: false as const, error: "Periode tidak valid." };

  const { db, schema } = createTenantDb(slug);
  const [row] = await db.insert(schema.annualReports)
    .values({ year, periodStart, periodEnd, createdBy: access.tenantUser.id })
    .onConflictDoNothing({ target: schema.annualReports.year })
    .returning({ id: schema.annualReports.id });
  if (!row) return { success: false as const, error: `Laporan tahun ${year} sudah ada.` };
  revalidatePath(`/app/${slug}/laporan`);
  return { success: true as const, id: row.id };
}

/** Simpan sebagian isian. Nilai null/kosong = kembali ke nilai otomatis. */
export async function saveReportAction(
  slug: string, id: string,
  patch: { fields?: Record<string, string | null>; plans?: ReportPlanRow[]; cover?: ReportCover; finance?: ReportFinance },
) {
  const access = await gate(slug, canEdit);
  if (!access || !isUuid(id)) return DENIED;
  const clean = cleanPatch(patch);
  if (!clean.ok) return { success: false as const, error: clean.error };

  const { db, schema } = createTenantDb(slug);
  const t = schema.annualReports;
  const found = await db.transaction(async (tx) => {
    if (await isLocked(tx, schema, id)) return "signed" as const;
    const [row] = await tx.select({ content: t.content }).from(t).where(eq(t.id, id)).for("update").limit(1);
    if (!row) return false;
    const fields = { ...(row.content.fields ?? {}) };
    for (const [k, v] of Object.entries(clean.fields)) {
      if (v) fields[k] = v; else delete fields[k];
    }
    await tx.update(t).set({
      content: { fields, plans: clean.plans ?? row.content.plans ?? [], cover: clean.cover ?? row.content.cover, finance: clean.finance ?? row.content.finance }, updatedAt: new Date(),
    }).where(eq(t.id, id));
    return true;
  });
  if (found === "signed") return { success: false as const, error: "Laporan sudah ditandatangani. Cabut tanda tangan dulu untuk mengubah." };
  if (!found) return { success: false as const, error: "Laporan tidak ditemukan." };
  revalidatePath(`/app/${slug}/laporan/${id}`);
  return { success: true as const };
}

export async function deleteReportAction(slug: string, id: string) {
  const access = await gate(slug, canDelete);
  if (!access || !isUuid(id)) return DENIED;
  const { db, schema } = createTenantDb(slug);
  const removed = await db.transaction(async (tx) => {
    if (await isLocked(tx, schema, id)) return false;
    await tx.delete(schema.annualReports).where(eq(schema.annualReports.id, id));
    return true;
  });
  if (!removed) return { success: false as const, error: "Laporan sudah ditandatangani. Cabut tanda tangan dulu untuk menghapus." };
  revalidatePath(`/app/${slug}/laporan`);
  return { success: true as const };
}

// ── Tanda tangan digital (izin diperiksa lagi di lib) ────────────────────────

export async function finalizeReportAction(slug: string, id: string, chosen: Record<ReportSignRole, string>) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  try {
    const res = await finalizeReport(slug, access, id, chosen);
    if (res.success) revalidatePath(`/app/${slug}/laporan/${id}`);
    return res;
  } catch (err) {
    console.error("[finalizeReportAction]", (err as { code?: string })?.code ?? (err as Error)?.name);
    return { success: false as const, error: "Gagal menyiapkan tanda tangan." };
  }
}

export async function reopenReportAction(slug: string, id: string) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  const res = await reopenReport(slug, access, id);
  if (res.success) revalidatePath(`/app/${slug}/laporan/${id}`);
  return res;
}

export async function revokeSignaturesAction(slug: string, id: string) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  const res = await revokeSignatures(slug, access, id);
  if (res.success) revalidatePath(`/app/${slug}/laporan/${id}`);
  return res;
}

export async function reportSignLinkAction(slug: string, id: string, role: ReportSignRole) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  return signLink(slug, access, id, role);
}

export async function submitReportAction(slug: string, id: string) {
  const access = await gate(slug, canEdit);
  if (!access) return DENIED;
  try {
    const res = await submitReport(slug, access, id);
    if (res.success) revalidatePath(`/app/${slug}/laporan/${id}`);
    return res;
  } catch (err) {
    console.error("[submitReportAction]", (err as { code?: string })?.code ?? (err as Error)?.name);
    return { success: false as const, error: "Gagal mengirim laporan." };
  }
}
