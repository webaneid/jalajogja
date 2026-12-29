"use server";

// Program Kerja. Izin: programScope (ADR-0013), diperiksa ulang di setiap aksi.
import { revalidatePath } from "next/cache";
import { createTenantDb } from "@jalajogja/db";
import { getCurrentSession, getTenantAccess } from "@/lib/tenant";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";
import { deleteProgram, saveProgram } from "@/lib/work-program-data.server";
import type { WorkProgramInput } from "@/lib/work-program";
import { moveProgram } from "@/lib/work-program-flow.server";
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
