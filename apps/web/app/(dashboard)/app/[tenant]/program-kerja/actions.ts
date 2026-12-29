"use server";

// Program Kerja. Izin: programScope (ADR-0013), diperiksa ulang di setiap aksi.
import { revalidatePath } from "next/cache";
import { createTenantDb, type ActivityAttachment } from "@jalajogja/db";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";
import { deleteProgram, saveProgram } from "@/lib/work-program-data.server";
import type { WorkProgramInput } from "@/lib/work-program";
import { moveProgram } from "@/lib/work-program-flow.server";
import { changeAttachments, deleteRealization, saveRealization, verifyRealization } from "@/lib/work-realization.server";
import type { RealizationInput } from "@/lib/work-realization";
import { addEvaluation, deleteEvaluation, linkActivity, setProgramState, unlinkActivity } from "@/lib/work-evaluation.server";
import { deletePrivate } from "@/lib/minio";
import type { WorkProgramAction } from "@jalajogja/db";

const DENIED = { success: false as const, error: "Akses ditolak." };

async function gate(slug: string) {
  const access = await getTenantAccess(slug);
  if (!access) return null;
  const tc = createTenantDb(slug);
  const scope = await programScope(tc, access.tenantUser);
  return hasProgramAccess(scope) ? { access, tc, scope } : null;
}

export async function saveWorkProgramAction(slug: string, id: string | null, input: WorkProgramInput) {
  const g = await gate(slug);
  if (!g) return DENIED;
  try {
    const res = await saveProgram(g.tc, g.scope, g.access.tenantUser.id, id, input);
    if (res.success) revalidatePath(`/app/${slug}/program-kerja`, "layout");
    return res;
  } catch (err) {
    console.error("[saveWorkProgramAction]", err);
    return { success: false as const, error: "Gagal menyimpan." };
  }
}

export async function deleteWorkProgramAction(slug: string, id: string) {
  const g = await gate(slug);
  if (!g) return DENIED;
  const res = await deleteProgram(g.tc, g.scope, id);
  if (res.success) revalidatePath(`/app/${slug}/program-kerja`, "layout");
  return res;
}

/** Ajukan, sahkan, kembalikan, atau buka revisi — satu atau banyak program. */
export async function moveWorkProgramsAction(slug: string, ids: string[], action: WorkProgramAction, note = "") {
  const g = await gate(slug);
  if (!g) return DENIED;
  try {
    const name = (await getCurrentSession())?.user.name || "-";
    const res = await moveProgram(g.tc, g.scope, { id: g.access.tenantUser.id, name }, ids, action, note);
    if (res.success) revalidatePath(`/app/${slug}`, "layout");
    return res;
  } catch (err) {
    console.error("[moveWorkProgramsAction]", err);
    return { success: false as const, error: "Gagal menyimpan." };
  }
}

// ── Pelaksanaan ──────────────────────────────────────────────────────────────

type Gate = NonNullable<Awaited<ReturnType<typeof gate>>>;

async function withGate<T extends { success: boolean }>(slug: string, run: (g: Gate) => Promise<T>) {
  const g = await gate(slug);
  if (!g) return DENIED;
  try {
    const res = await run(g);
    // Kegiatan ini juga tampil di Laporan Tahunan
    if (res.success) revalidatePath(`/app/${slug}`, "layout");
    return res;
  } catch (err) {
    console.error("[program-kerja/pelaksanaan]", err);
    return { success: false as const, error: "Gagal menyimpan." };
  }
}

async function dropFiles(slug: string, files: ActivityAttachment[] | undefined) {
  for (const f of files ?? []) await deletePrivate(slug, f.key).catch((e) => console.error("[hapus berkas laporan]", e));
}

export async function saveRealizationAction(slug: string, programId: string, activityId: string | null, input: RealizationInput) {
  return withGate(slug, (g) => saveRealization(g.tc, g.scope, g.access.tenantUser.id, programId, activityId, input));
}

export async function deleteRealizationAction(slug: string, programId: string, activityId: string) {
  return withGate(slug, async (g) => {
    const res = await deleteRealization(g.tc, g.scope, programId, activityId);
    if (res.success) await dropFiles(slug, res.removed);
    return res;
  });
}

export async function verifyRealizationAction(slug: string, programId: string, activityId: string, verified: boolean) {
  return withGate(slug, async (g) =>
    verifyRealization(g.tc, g.scope, (await getCurrentSession())?.user.name || "-", programId, activityId, verified === true));
}

export async function removeAttachmentAction(slug: string, programId: string, activityId: string, fileId: string) {
  return withGate(slug, async (g) => {
    const res = await changeAttachments(g.tc, g.scope, programId, activityId, { remove: String(fileId) });
    if (res.success) await dropFiles(slug, res.removed);
    return res;
  });
}

// ── Evaluasi ─────────────────────────────────────────────────────────────────

const actorOf = async (g: Gate) => ({ id: g.access.tenantUser.id, name: (await getCurrentSession())?.user.name || "-" });

export async function addEvaluationAction(slug: string, programId: string, input: { meetingDate: string; note: string; followUp: string }) {
  return withGate(slug, async (g) => addEvaluation(g.tc, g.scope, await actorOf(g), programId, input));
}

export async function deleteEvaluationAction(slug: string, programId: string, noteId: string) {
  return withGate(slug, (g) => deleteEvaluation(g.tc, g.scope, g.access.tenantUser.id, programId, noteId));
}

export async function setProgramStateAction(slug: string, programId: string, action: "postpone" | "cancel" | "resume", reason: string) {
  return withGate(slug, async (g) => setProgramState(g.tc, g.scope, await actorOf(g), programId, action, reason));
}

export async function linkActivityAction(slug: string, programId: string, activityId: string) {
  return withGate(slug, (g) => linkActivity(g.tc, g.scope, programId, activityId));
}

export async function unlinkActivityAction(slug: string, programId: string, activityId: string) {
  return withGate(slug, (g) => unlinkActivity(g.tc, g.scope, programId, activityId));
}
