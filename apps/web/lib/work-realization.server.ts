import "server-only";

// Pelaksanaan program = baris `activities` (isi Laporan Tahunan) yang tertaut ke program. Izinnya mengikuti program.
import { and, asc, desc, eq, inArray, like, sql } from "drizzle-orm";
import type { ActivityAttachment, createTenantDb } from "@jalajogja/db";
import { canManageProgram, type ProgramScope } from "@/lib/work-program-access.server";
import { getProgram } from "@/lib/work-program-data.server";
import { MAX_ATTACHMENTS, parseRealization, type RealizationInput } from "@/lib/work-realization";
import { isUuid } from "@/lib/activities";

type TenantClient = ReturnType<typeof createTenantDb>;
type Program = NonNullable<Awaited<ReturnType<typeof getProgram>>>;
type Result = { success: true; id: string; removed?: ActivityAttachment[] } | { success: false; error: string };
const fail = (error: string): Result => ({ success: false, error });
const NOT_FOUND = "Data tidak ditemukan.";
/** Folder foto yang diunggah lewat formulir pelaksanaan (lihat route photos). */
export const PHOTO_PREFIX = "general/program-kerja/";

/** Boleh menulis pelaksanaan: mengelola divisinya dan periodenya belum selesai. */
export const canReport = (scope: ProgramScope, p: Program) =>
  p.term.status !== "closed" && canManageProgram(scope, p.termId, p.divisionId);

export async function listRealizations({ db: tdb, schema }: TenantClient, programId: string) {
  return tdb.select().from(schema.activities).where(eq(schema.activities.workProgramId, programId))
    .orderBy(asc(schema.activities.startDate));
}

/** null bila program tak boleh dilihat atau kegiatan itu bukan milik program ini. */
export async function getRealization(tc: TenantClient, scope: ProgramScope, programId: string, activityId: string) {
  const program = await getProgram(tc, scope, programId);
  if (!program || !isUuid(activityId)) return null;
  const { db: tdb, schema } = tc;
  const [activity] = await tdb.select().from(schema.activities)
    .where(and(eq(schema.activities.id, activityId), eq(schema.activities.workProgramId, program.id))).limit(1);
  return activity ? { program, activity } : null;
}

export async function publishedPosts({ db: tdb, schema }: TenantClient) {
  return tdb.select({ id: schema.posts.id, title: schema.posts.title, slug: schema.posts.slug }).from(schema.posts)
    .where(eq(schema.posts.status, "published")).orderBy(desc(schema.posts.createdAt)).limit(500);
}

export async function saveRealization(
  tc: TenantClient, scope: ProgramScope, userId: string, programId: string, activityId: string | null, input: RealizationInput,
): Promise<Result> {
  const current = activityId === null ? null : await getRealization(tc, scope, programId, activityId);
  if (activityId !== null && !current) return fail(NOT_FOUND);
  const program = current?.program ?? await getProgram(tc, scope, programId);
  if (!program) return fail(NOT_FOUND);
  if (!canReport(scope, program)) return fail("Anda tidak bisa melapor untuk program ini.");
  if (!current && program.status !== "approved") return fail("Hanya program yang sudah disahkan yang bisa dilaporkan.");
  if (!current && program.stateOverride === "dibatalkan") return fail("Program ini dibatalkan.");

  const parsed = parseRealization(input, program.program);
  if (!parsed.ok) return fail(parsed.error);
  const values = parsed.values;
  if (values.startDate < program.term.startDate || (program.term.endDate && values.startDate > program.term.endDate))
    return fail("Tanggal di luar periode kepengurusan.");

  const { db: tdb, schema } = tc;
  // Foto: hanya yang sudah menempel di kegiatan ini, atau unggahan sendiri lewat formulir pelaksanaan
  if (values.photoIds.length) {
    const mine = await tdb.select({ id: schema.media.id }).from(schema.media).where(and(
      inArray(schema.media.id, values.photoIds), eq(schema.media.uploadedBy, userId), like(schema.media.path, `${PHOTO_PREFIX}%`),
    ));
    const allowed = new Set([...(current?.activity.photoIds ?? []), ...mine.map((m) => m.id)]);
    values.photoIds = values.photoIds.filter((p) => allowed.has(p));
  }
  if (values.postIds.length) {
    const found = await tdb.select({ id: schema.posts.id }).from(schema.posts)
      .where(and(inArray(schema.posts.id, values.postIds), eq(schema.posts.status, "published")));
    const ok = new Set(found.map((f) => f.id));
    values.postIds = values.postIds.filter((p) => ok.has(p));
  }

  const t = schema.activities;
  if (current) {
    // Isi berubah → verifikasi lama tidak berlaku
    await tdb.update(t).set({ ...values, verifiedAt: null, verifiedName: null, updatedAt: new Date() })
      .where(and(eq(t.id, current.activity.id), eq(t.workProgramId, program.id)));
    return { success: true, id: current.activity.id };
  }
  const [row] = await tdb.insert(t).values({ ...values, workProgramId: program.id, createdBy: userId }).returning({ id: t.id });
  return { success: true, id: row!.id };
}

/** `removed` = berkas privat yang harus dihapus pemanggil. */
export async function deleteRealization(tc: TenantClient, scope: ProgramScope, programId: string, activityId: string): Promise<Result> {
  const current = await getRealization(tc, scope, programId, activityId);
  if (!current) return fail(NOT_FOUND);
  if (!canReport(scope, current.program)) return fail("Tidak bisa dihapus.");
  const [row] = await tc.db.delete(tc.schema.activities)
    .where(and(eq(tc.schema.activities.id, current.activity.id), eq(tc.schema.activities.workProgramId, current.program.id)))
    .returning({ attachments: tc.schema.activities.attachments });
  return { success: true, id: current.activity.id, removed: row?.attachments ?? [] };
}

/** Sekretaris, Ketua, Owner. Hanya tanda — laporan tetap masuk Laporan Tahunan tanpa ini. */
export async function verifyRealization(
  tc: TenantClient, scope: ProgramScope, actorName: string, programId: string, activityId: string, verified: boolean,
): Promise<Result> {
  const current = await getRealization(tc, scope, programId, activityId);
  if (!current) return fail(NOT_FOUND);
  if (!scope.manageAll || current.program.term.status === "closed") return fail("Hanya Sekretaris, Ketua, atau Owner.");
  // Hanya bila isinya masih yang barusan dibaca
  const done = await tc.db.update(tc.schema.activities)
    .set({ verifiedAt: verified ? new Date() : null, verifiedName: verified ? actorName.slice(0, 200) : null })
    .where(and(eq(tc.schema.activities.id, current.activity.id),
      sql`date_trunc('milliseconds', ${tc.schema.activities.updatedAt}) = ${current.activity.updatedAt.toISOString()}::timestamptz`))
    .returning({ id: tc.schema.activities.id });
  if (!done.length) return fail("Laporan baru saja diubah, muat ulang halaman.");
  return { success: true, id: current.activity.id };
}

/** Tambah/lepas berkas dengan baris dikunci supaya unggahan bersamaan tidak saling menimpa. */
export async function changeAttachments(
  tc: TenantClient, scope: ProgramScope, programId: string, activityId: string,
  change: { add: ActivityAttachment } | { remove: string },
): Promise<Result> {
  const current = await getRealization(tc, scope, programId, activityId);
  if (!current) return fail(NOT_FOUND);
  if (!canReport(scope, current.program)) return fail("Tidak bisa diubah.");
  const t = tc.schema.activities;
  return tc.db.transaction(async (tx) => {
    const [row] = await tx.select({ attachments: t.attachments }).from(t)
      .where(and(eq(t.id, current.activity.id), eq(t.workProgramId, current.program.id))).for("update");
    if (!row) return fail(NOT_FOUND);
    let next: ActivityAttachment[], removed: ActivityAttachment[] = [];
    if ("add" in change) {
      if (row.attachments.length >= MAX_ATTACHMENTS) return fail(`Maksimal ${MAX_ATTACHMENTS} berkas.`);
      next = [...row.attachments, change.add];
    } else {
      removed = row.attachments.filter((a) => a.id === change.remove);
      if (!removed.length) return fail(NOT_FOUND);
      next = row.attachments.filter((a) => a.id !== change.remove);
    }
    await tx.update(t).set({ attachments: next, verifiedAt: null, verifiedName: null, updatedAt: new Date() })
      .where(eq(t.id, current.activity.id));
    return { success: true as const, id: current.activity.id, removed };
  });
}
