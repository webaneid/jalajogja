import "server-only";

// Baca/tulis Program Kerja. Semua fungsi menerima ProgramScope: yang tidak berhak = tidak ditemukan.
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, members, type createTenantDb } from "@jalajogja/db";
import { canApproveProgram, canManageProgram, canSeeProgram, type ProgramScope } from "@/lib/work-program-access.server";
import { parseWorkProgram, type WorkProgramInput } from "@/lib/work-program";
import { canonicalUuid } from "@/lib/officer-term";
import { isUuid } from "@/lib/activities";

type TenantClient = ReturnType<typeof createTenantDb>;

export async function officerNames({ db: tdb, schema }: TenantClient, termId: string) {
  const officers = await tdb.select({
    id: schema.officers.id, memberId: schema.officers.memberId, divisionId: schema.officers.divisionId,
    position: schema.officers.position, isActive: schema.officers.isActive,
  }).from(schema.officers).where(eq(schema.officers.termId, termId)).orderBy(asc(schema.officers.sortOrder));
  const ids = [...new Set(officers.map((o) => o.memberId))];
  const names = ids.length
    ? await db.select({ id: members.id, name: members.name }).from(members).where(inArray(members.id, ids))
    : [];
  const byId = new Map(names.map((n) => [n.id, n.name]));
  return officers.map((o) => ({ ...o, name: byId.get(o.memberId) ?? "-" }));
}

/** Periode yang bisa dibuka orang ini; yang pertama = bawaan (aktif, lalu terbaru). */
export async function visibleTerms({ db: tdb, schema }: TenantClient, scope: ProgramScope) {
  const all = await tdb.select().from(schema.officerTerms).orderBy(desc(schema.officerTerms.startDate));
  return all.filter((t) => scope.seeAll || t.id === scope.activeTermId)
    .sort((a, b) => Number(b.status === "active") - Number(a.status === "active"));
}

/** Divisi (dan Pengurus Harian) dalam satu periode beserta pengurusnya, untuk formulir. */
export async function formOptions(tc: TenantClient, scope: ProgramScope, termId: string) {
  const { db: tdb, schema } = tc;
  const divisions = await tdb.select({ id: schema.divisions.id, name: schema.divisions.name }).from(schema.divisions)
    .where(and(eq(schema.divisions.termId, termId), eq(schema.divisions.isActive, true))).orderBy(asc(schema.divisions.sortOrder));
  const officers = (await officerNames(tc, termId)).filter((o) => o.isActive);
  return [{ id: null as string | null, name: "Pengurus Harian" }, ...divisions]
    .filter((d) => canManageProgram(scope, termId, d.id))
    .map((d) => ({
      ...d,
      officers: officers.filter((o) => o.divisionId === d.id).map((o) => ({ id: o.id, label: `${o.name} (${o.position})` })),
    }));
}

export async function listPrograms(tc: TenantClient, scope: ProgramScope, termId: string) {
  const { db: tdb, schema } = tc;
  const t = schema.workPrograms;
  const rows = (await tdb.select().from(t).where(eq(t.termId, termId)).orderBy(asc(t.startMonth), asc(t.title)))
    .filter((r) => canSeeProgram(scope, r.termId, r.divisionId));
  if (!rows.length) return [];
  const officers = await officerNames(tc, termId);
  const divisions = await tdb.select({ id: schema.divisions.id, name: schema.divisions.name }).from(schema.divisions)
    .where(eq(schema.divisions.termId, termId));
  const done = await tdb.select({ id: schema.activities.workProgramId }).from(schema.activities)
    .where(inArray(schema.activities.workProgramId, rows.map((r) => r.id)));
  return rows.map((r) => ({
    ...r,
    done: done.filter((d) => d.id === r.id).length,
    divisionName: divisions.find((d) => d.id === r.divisionId)?.name ?? "Pengurus Harian",
    picName: officers.find((o) => o.id === r.picOfficerId)?.name ?? null,
  }));
}

export async function getProgram(tc: TenantClient, scope: ProgramScope, id: string) {
  if (!isUuid(id)) return null;
  const { db: tdb, schema } = tc;
  const [row] = await tdb.select().from(schema.workPrograms).where(eq(schema.workPrograms.id, id)).limit(1);
  if (!row || !canSeeProgram(scope, row.termId, row.divisionId)) return null;
  const [term] = await tdb.select().from(schema.officerTerms).where(eq(schema.officerTerms.id, row.termId)).limit(1);
  if (!term) return null;
  const logs = await tdb.select().from(schema.workProgramLogs).where(eq(schema.workProgramLogs.programId, row.id))
    .orderBy(desc(schema.workProgramLogs.createdAt));
  const open = term.status !== "closed";
  const officer = (await officerNames(tc, row.termId)).find((o) => o.id === row.picOfficerId);
  const [division] = row.divisionId
    ? await tdb.select({ name: schema.divisions.name, parentId: schema.divisions.parentId })
      .from(schema.divisions).where(eq(schema.divisions.id, row.divisionId)).limit(1)
    : [];
  const [superior] = division?.parentId
    ? await tdb.select({ name: schema.divisions.name }).from(schema.divisions).where(eq(schema.divisions.id, division.parentId)).limit(1)
    : [];
  const decides = open && canApproveProgram(scope, row.termId, row.divisionId);
  return {
    ...row, term, logs,
    canDecide: decides && row.status === "submitted",
    canReopen: decides && row.status === "approved",
    canDecideState: decides && row.status === "approved",
    superiorName: superior?.name ?? null,
    divisionName: division?.name ?? "Pengurus Harian",
    picName: officer ? `${officer.name} (${officer.position})` : null,
    editable: row.status === "draft" && term.status !== "closed" && canManageProgram(scope, row.termId, row.divisionId),
    // Pernah disahkan = tidak bisa dihapus (riwayatnya dipertahankan)
    everApproved: logs.some((l) => l.action === "approve"),
  };
}

// Diulang di WHERE: yang baru saja dipindah divisi atau diajukan tidak ikut tertimpa
const stillSameDraft = (t: TenantClient["schema"]["workPrograms"], c: { id: string; divisionId: string | null }) =>
  and(eq(t.id, c.id), eq(t.status, "draft"), c.divisionId ? eq(t.divisionId, c.divisionId) : isNull(t.divisionId));

type Result = { success: true; id: string } | { success: false; error: string };
const fail = (error: string): Result => ({ success: false, error });
const NOT_FOUND = "Program tidak ditemukan.";

export async function saveProgram(
  tc: TenantClient, scope: ProgramScope, userId: string, id: string | null, input: WorkProgramInput,
): Promise<Result> {
  const { db: tdb, schema } = tc;
  const t = schema.workPrograms;
  const current = id === null ? null : await getProgram(tc, scope, id);
  if (id !== null && !current) return fail(NOT_FOUND);
  if (current && !current.editable) return fail("Program ini tidak bisa diubah.");

  const termId = current?.termId ?? canonicalUuid(input?.termId);
  const divisionId = canonicalUuid(input?.divisionId);
  if (!termId || divisionId === undefined || !canManageProgram(scope, termId, divisionId)) return fail("Akses ditolak.");
  const [term] = await tdb.select().from(schema.officerTerms).where(eq(schema.officerTerms.id, termId)).limit(1);
  if (!term || term.status === "closed") return fail("Periode ini sudah selesai.");
  if (divisionId) {
    const [d] = await tdb.select({ termId: schema.divisions.termId, isActive: schema.divisions.isActive })
      .from(schema.divisions).where(eq(schema.divisions.id, divisionId)).limit(1);
    if (!d || d.termId !== termId || !d.isActive) return fail("Divisi tidak ada di periode ini.");
  }

  const parsed = parseWorkProgram(input, term);
  if (!parsed.ok) return fail(parsed.error);
  const { values } = parsed;
  if (values.picOfficerId) {
    const [o] = await tdb.select({ termId: schema.officers.termId, divisionId: schema.officers.divisionId, isActive: schema.officers.isActive })
      .from(schema.officers).where(eq(schema.officers.id, values.picOfficerId)).limit(1);
    // Yang sudah tersimpan boleh tetap walau orangnya kini nonaktif
    if (!o || o.termId !== termId || o.divisionId !== divisionId || (!o.isActive && values.picOfficerId !== current?.picOfficerId))
      return fail("Penanggung jawab bukan pengurus aktif divisi ini.");
  }

  if (current) {
    const rows = await tdb.update(t).set({ ...values, divisionId, updatedAt: new Date() })
      .where(stillSameDraft(t, current)).returning({ id: t.id });
    return rows.length ? { success: true, id: current.id } : fail("Program ini tidak bisa diubah.");
  }
  const [row] = await tdb.insert(t).values({ ...values, termId, divisionId, createdBy: userId }).returning({ id: t.id });
  return { success: true, id: row!.id };
}

export async function deleteProgram(tc: TenantClient, scope: ProgramScope, id: string): Promise<Result> {
  const current = await getProgram(tc, scope, id);
  if (!current) return fail(NOT_FOUND);
  if (!current.editable) return fail("Program ini tidak bisa dihapus.");
  if (current.everApproved) return fail("Program yang pernah disahkan tidak bisa dihapus.");
  const t = tc.schema.workPrograms;
  const rows = await tc.db.delete(t).where(stillSameDraft(t, current)).returning({ id: t.id });
  return rows.length ? { success: true, id: current.id } : fail("Program ini tidak bisa dihapus.");
}
