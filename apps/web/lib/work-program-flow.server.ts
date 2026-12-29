import "server-only";

// Alur pengesahan: Draf → Diajukan → Disahkan; dikembalikan atau dibuka revisi kembali ke Draf.
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import type { createTenantDb, WorkProgramAction } from "@jalajogja/db";
import { canApproveProgram, canManageProgram, canSeeProgram, isMyTurn, type ProgramScope } from "@/lib/work-program-access.server";
import { isUuid } from "@/lib/activities";

type TenantClient = ReturnType<typeof createTenantDb>;

const FLOW = {
  submit:  { from: "draft",     to: "submitted", noteRequired: false },
  approve: { from: "submitted", to: "approved",  noteRequired: false },
  return:  { from: "submitted", to: "draft",     noteRequired: true },
  reopen:  { from: "approved",  to: "draft",     noteRequired: true },
} as const;

/** Semua atau tidak sama sekali: satu saja yang tidak boleh, tidak ada yang berubah. */
export async function moveProgram(
  { db: tdb, schema }: TenantClient, scope: ProgramScope, actor: { id: string; name: string },
  ids: string[], action: WorkProgramAction, note: string,
): Promise<{ success: true; count: number } | { success: false; error: string }> {
  const fail = (error: string) => ({ success: false as const, error });
  if (!Object.hasOwn(FLOW, action)) return fail("Tindakan tidak dikenal.");
  const list = Array.isArray(ids) ? [...new Set(ids.filter(isUuid).map((i) => i.toLowerCase()))] : [];
  if (!list.length || list.length > 200 || list.length !== new Set(ids).size) return fail("Program tidak valid.");
  const DENIED = "Hanya atasan divisi, Ketua Umum, atau Owner yang bisa melakukan ini.";
  if (action !== "submit" && !scope.approveAll && !scope.below.length) return fail(DENIED);
  const flow = FLOW[action as keyof typeof FLOW];
  const text = typeof note === "string" ? note.trim().slice(0, 1000) : "";
  if (flow.noteRequired && !text) return fail("Tulis alasannya.");

  const t = schema.workPrograms;
  // Baris dikunci: status, divisi, dan periode yang diperiksa adalah yang diubah
  return tdb.transaction(async (tx) => {
    const rows = await tx.select({ termId: t.termId, divisionId: t.divisionId, status: t.status, termStatus: schema.officerTerms.status })
      .from(t).innerJoin(schema.officerTerms, eq(schema.officerTerms.id, t.termId)).where(inArray(t.id, list)).for("update");
    if (rows.length !== list.length) return fail("Program tidak ditemukan.");
    // Izin diperiksa untuk semua baris dulu, supaya jawaban tidak membedakan "ada tapi bukan milikmu"
    if (action === "submit" && rows.some((r) => !canManageProgram(scope, r.termId, r.divisionId))) return fail("Program tidak ditemukan.");
    if (action !== "submit") {
      if (rows.some((r) => !canSeeProgram(scope, r.termId, r.divisionId))) return fail("Program tidak ditemukan.");
      if (rows.some((r) => !canApproveProgram(scope, r.termId, r.divisionId))) return fail(DENIED);
    }
    for (const r of rows) {
      if (r.termStatus === "closed") return fail("Periode ini sudah selesai.");
      if (r.status !== flow.from) return fail("Status program sudah berubah, muat ulang halaman.");
    }
    await tx.update(t).set({ status: flow.to, updatedAt: new Date() }).where(inArray(t.id, list));
    await tx.insert(schema.workProgramLogs).values(list.map((programId) => ({
      programId, action, note: text || null, actorId: actor.id, actorName: actor.name.slice(0, 200),
    })));
    return { success: true as const, count: list.length };
  });
}

/** Angka di menu: yang menunggu keputusan orang ini, ditambah draf divisinya yang dikembalikan atau dibuka revisi. */
export async function programBadge({ db: tdb, schema }: TenantClient, scope: ProgramScope): Promise<number> {
  const t = schema.workPrograms;
  let waiting = 0;
  if (scope.approveAll || scope.below.length) {
    const rows = await tdb.select({ termId: t.termId, divisionId: t.divisionId }).from(t)
      .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, t.termId))
      .where(and(eq(t.status, "submitted"), ne(schema.officerTerms.status, "closed")));
    waiting = rows.filter((r) => isMyTurn(scope, r.termId, r.divisionId)).length;
  }
  // Owner/Ketua Umum hanya menghitung keputusan; draf yang dikembalikan urusan divisinya
  if (scope.approveAll || !scope.activeTermId || !scope.own.length) return waiting;
  const drafts = (await tdb.select({ id: t.id, divisionId: t.divisionId }).from(t)
    .where(and(eq(t.termId, scope.activeTermId), eq(t.status, "draft"))))
    .filter((d) => scope.own.includes(d.divisionId));
  if (!drafts.length) return waiting;
  const logs = await tdb.select({ programId: schema.workProgramLogs.programId, action: schema.workProgramLogs.action })
    .from(schema.workProgramLogs)
    .where(and(inArray(schema.workProgramLogs.programId, drafts.map((d) => d.id)),
      inArray(schema.workProgramLogs.action, ["submit", "approve", "return", "reopen"])))
    .orderBy(desc(schema.workProgramLogs.createdAt));
  return waiting + drafts.filter((d) => ["return", "reopen"].includes(logs.find((l) => l.programId === d.id)?.action ?? "")).length;
}
