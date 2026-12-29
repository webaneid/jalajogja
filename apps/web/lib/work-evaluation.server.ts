import "server-only";

// Evaluasi program kerja: rekap, catatan rapat, tunda/batalkan, dan menautkan kegiatan yang sudah ada.
import { and, asc, desc, eq, inArray, isNull, gte, lte, sql } from "drizzle-orm";
import type { createTenantDb } from "@jalajogja/db";
import { canApproveProgram, canManageProgram, type ProgramScope } from "@/lib/work-program-access.server";
import { getProgram, listPrograms } from "@/lib/work-program-data.server";
import { budgetTotal, currentMonth, programState } from "@/lib/work-program";
import { isUuid } from "@/lib/activities";

type TenantClient = ReturnType<typeof createTenantDb>;
type Actor = { id: string; name: string };
type Result = { success: true } | { success: false; error: string };
const fail = (error: string): Result => ({ success: false, error });
const NOT_FOUND = "Data tidak ditemukan.";

/** Semua program yang boleh dilihat dalam satu periode, lengkap dengan realisasinya. */
export async function evaluationRows(tc: TenantClient, scope: ProgramScope, termId: string) {
  const rows = await listPrograms(tc, scope, termId);
  if (!rows.length) return [];
  const { db: tdb, schema } = tc;
  const ids = rows.map((r) => r.id);
  const reports = await tdb.select({
    programId: schema.activities.workProgramId, outcome: schema.activities.outcome,
    spent: schema.activities.budgetActual, participants: schema.activities.participants,
  }).from(schema.activities).where(inArray(schema.activities.workProgramId, ids));
  const notes = await tdb.select().from(schema.workProgramEvaluations)
    .where(inArray(schema.workProgramEvaluations.programId, ids))
    .orderBy(desc(schema.workProgramEvaluations.meetingDate), desc(schema.workProgramEvaluations.createdAt));
  const month = currentMonth();
  return rows.map((r) => {
    const mine = reports.filter((a) => a.programId === r.id);
    const last = notes.find((n) => n.programId === r.id);
    return {
      ...r,
      state: programState(r, month),
      spent: mine.reduce((sum, a) => sum + budgetTotal(a.spent), 0),
      achieved: mine.filter((a) => a.outcome === "tercapai").length,
      participants: mine.reduce((sum, a) => sum + (a.participants ?? 0), 0),
      lastNote: last ? { date: last.meetingDate, note: last.note, followUp: last.followUp } : null,
    };
  });
}

export async function listEvaluations({ db: tdb, schema }: TenantClient, programId: string) {
  const t = schema.workProgramEvaluations;
  return tdb.select().from(t).where(eq(t.programId, programId)).orderBy(desc(t.meetingDate), desc(t.createdAt));
}

/** Catatan rapat: yang mengelola divisinya, program yang sudah disahkan, periode belum selesai. */
export async function addEvaluation(
  tc: TenantClient, scope: ProgramScope, actor: Actor, programId: string,
  input: { meetingDate: string; note: string; followUp: string },
): Promise<Result> {
  const p = await getProgram(tc, scope, programId);
  if (!p) return fail(NOT_FOUND);
  if (p.term.status === "closed" || !canManageProgram(scope, p.termId, p.divisionId)) return fail("Anda tidak bisa mencatat evaluasi.");
  if (p.status !== "approved") return fail("Evaluasi untuk program yang sudah disahkan.");
  const day = String(input?.meetingDate ?? "");
  const parsed = new Date(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day
    || day < "1990-01-01" || day > "2100-12-31") return fail("Tanggal rapat wajib diisi.");
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 3000) : "";
  if (!note) return fail("Catatan wajib diisi.");
  const followUp = (typeof input.followUp === "string" ? input.followUp.trim().slice(0, 2000) : "") || null;
  await tc.db.insert(tc.schema.workProgramEvaluations).values({
    programId: p.id, meetingDate: day, note, followUp, actorId: actor.id, actorName: actor.name.slice(0, 200),
  });
  return { success: true };
}

/** Hapus catatan: penulisnya sendiri atau pimpinan. */
export async function deleteEvaluation(
  tc: TenantClient, scope: ProgramScope, userId: string, programId: string, noteId: string,
): Promise<Result> {
  const p = await getProgram(tc, scope, programId);
  if (!p || !isUuid(noteId)) return fail(NOT_FOUND);
  if (p.term.status === "closed" || !canManageProgram(scope, p.termId, p.divisionId)) return fail("Tidak bisa dihapus.");
  const t = tc.schema.workProgramEvaluations;
  const gone = await tc.db.delete(t).where(and(
    eq(t.id, noteId), eq(t.programId, p.id), scope.manageAll ? undefined : eq(t.actorId, userId),
  )).returning({ id: t.id });
  return gone.length ? { success: true } : fail("Hanya penulisnya atau pimpinan yang bisa menghapus.");
}

/** Tunda, batalkan, atau lanjutkan: keputusan atasan, beralasan, tercatat. */
export async function setProgramState(
  tc: TenantClient, scope: ProgramScope, actor: Actor, programId: string, action: "postpone" | "cancel" | "resume", reason: string,
): Promise<Result> {
  const p = await getProgram(tc, scope, programId);
  if (!p) return fail(NOT_FOUND);
  if (!canApproveProgram(scope, p.termId, p.divisionId)) return fail("Hanya atasan divisi, Ketua Umum, atau Owner.");
  if (p.term.status === "closed") return fail("Periode ini sudah selesai.");
  if (p.status !== "approved") return fail("Hanya untuk program yang sudah disahkan.");
  if (!["postpone", "cancel", "resume"].includes(action)) return fail("Tindakan tidak dikenal.");
  const text = typeof reason === "string" ? reason.trim().slice(0, 1000) : "";
  if (action !== "resume" && !text) return fail("Tulis alasannya.");
  if (action === "resume" && !p.stateOverride) return fail("Program ini tidak sedang ditunda atau dibatalkan.");
  const next = action === "postpone" ? "ditunda" as const : action === "cancel" ? "dibatalkan" as const : null;
  const done = await tc.db.transaction(async (tx) => {
    // Syarat status diulang: revisi yang baru dibuka tidak boleh ikut tertunda
    const rows = await tx.update(tc.schema.workPrograms).set({ stateOverride: next, updatedAt: new Date() })
      .where(and(eq(tc.schema.workPrograms.id, p.id), eq(tc.schema.workPrograms.status, "approved")))
      .returning({ id: tc.schema.workPrograms.id });
    if (!rows.length) return false;
    await tx.insert(tc.schema.workProgramLogs).values({
      programId: p.id, action, note: text || null, actorId: actor.id, actorName: actor.name.slice(0, 200),
    });
    return true;
  });
  return done ? { success: true } : fail("Status program sudah berubah, muat ulang halaman.");
}

// ── Kegiatan yang sudah ada (diisi lewat Laporan Tahunan) ────────────────────
// Menautkan memberi divisi hak mengubahnya, jadi hanya pimpinan (Owner/Ketua/Sekretaris).

export async function linkableActivities(tc: TenantClient, scope: ProgramScope, programId: string) {
  const p = await getProgram(tc, scope, programId);
  if (!p || !scope.manageAll || p.term.status === "closed" || p.status !== "approved" || p.stateOverride === "dibatalkan") return [];
  const t = tc.schema.activities;
  return tc.db.select({ id: t.id, title: t.title, startDate: t.startDate }).from(t).where(and(
    isNull(t.workProgramId), eq(t.kind, "kegiatan"), eq(t.program, p.program),
    gte(t.startDate, p.term.startDate), p.term.endDate ? lte(t.startDate, p.term.endDate) : undefined,
  )).orderBy(asc(t.startDate)).limit(300);
}

export async function linkActivity(tc: TenantClient, scope: ProgramScope, programId: string, activityId: string): Promise<Result> {
  if (!(await linkableActivities(tc, scope, programId)).some((a) => a.id === activityId)) return fail("Kegiatan tidak bisa ditautkan.");
  const t = tc.schema.activities;
  const done = await tc.db.update(t).set({ workProgramId: programId, updatedAt: new Date() })
    .where(and(eq(t.id, activityId), isNull(t.workProgramId))).returning({ id: t.id });
  return done.length ? { success: true } : fail("Kegiatan sudah tertaut.");
}

/** Lepas tautan: kegiatan kembali menjadi kegiatan biasa di Laporan Tahunan. Berkas privat harus dihapus dulu. */
export async function unlinkActivity(tc: TenantClient, scope: ProgramScope, programId: string, activityId: string): Promise<Result> {
  const p = await getProgram(tc, scope, programId);
  if (!p || !isUuid(activityId)) return fail(NOT_FOUND);
  if (!scope.manageAll || p.term.status === "closed") return fail("Hanya Sekretaris, Ketua, atau Owner.");
  const t = tc.schema.activities;
  const [row] = await tc.db.select({ attachments: t.attachments }).from(t)
    .where(and(eq(t.id, activityId), eq(t.workProgramId, p.id))).limit(1);
  if (!row) return fail(NOT_FOUND);
  if (row.attachments.length) return fail("Hapus dulu berkas laporannya.");
  const done = await tc.db.update(t).set({
    workProgramId: null, outcome: null, obstacles: null, budgetActual: {}, postIds: [],
    verifiedAt: null, verifiedName: null, updatedAt: new Date(),
  }).where(and(eq(t.id, activityId), eq(t.workProgramId, p.id), sql`jsonb_array_length(${t.attachments}) = 0`))
    .returning({ id: t.id });
  return done.length ? { success: true } : fail("Laporan baru saja diubah, muat ulang halaman.");
}
