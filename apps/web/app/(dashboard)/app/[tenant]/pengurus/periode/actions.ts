"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { activateTerm, createTerm, getTerm } from "@/lib/officer-term.server";

type Result<T = object> = ({ success: true } & T) | { success: false; error: string };
const DENIED = { success: false as const, error: "Akses ditolak." };
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

async function manager(slug: string) {
  const access = await getTenantAccess(slug);
  return access && canManageMembership(access.tenantUser) ? access : null;
}
const refresh = (slug: string) => revalidatePath(`/app/${slug}/pengurus`, "layout");

export async function saveTermAction(slug: string, data: {
  id?: string; name: string; startDate: string; endDate: string | null; copyFromId?: string | null;
}): Promise<Result<{ id: string }>> {
  if (!(await manager(slug))) return DENIED;
  const name = data.name?.trim().slice(0, 100);
  const endDate = data.endDate || null;
  if (!name) return { success: false, error: "Nama periode wajib diisi." };
  if (!ISO_DATE.test(data.startDate) || (endDate && !ISO_DATE.test(endDate))) return { success: false, error: "Tanggal tidak valid." };
  if (endDate && endDate < data.startDate) return { success: false, error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai." };

  const tenantDb = createTenantDb(slug);
  if (data.id) {
    const term = await getTerm(tenantDb, data.id);
    if (!term || term.status === "closed") return { success: false, error: "Periode tidak bisa diubah." };
    await tenantDb.db.update(tenantDb.schema.officerTerms)
      .set({ name, startDate: data.startDate, endDate, updatedAt: new Date() })
      .where(eq(tenantDb.schema.officerTerms.id, term.id));
    refresh(slug);
    return { success: true, id: term.id };
  }
  if (data.copyFromId && !(await getTerm(tenantDb, data.copyFromId))) return { success: false, error: "Periode sumber tidak ditemukan." };
  const id = await createTerm(tenantDb, { name, startDate: data.startDate, endDate, copyFromId: data.copyFromId });
  refresh(slug);
  return { success: true, id };
}

export async function activateTermAction(slug: string, termId: string): Promise<Result<{ summary: string }>> {
  const access = await manager(slug);
  if (!access) return DENIED;
  const term = await getTerm(createTenantDb(slug), termId);
  if (!term || term.status !== "draft") return { success: false, error: "Hanya periode Draf yang bisa diaktifkan." };

  const c = await activateTerm(slug, term.id, access.tenantUser);
  refresh(slug);
  return {
    success: true,
    summary: `Periode aktif. Akses: ${c.updated} diperbarui, ${c.granted} diberikan, ${c.invited} diundang.`,
  };
}

export async function closeTermAction(slug: string, termId: string): Promise<Result> {
  if (!(await manager(slug))) return DENIED;
  const tenantDb = createTenantDb(slug);
  const term = await getTerm(tenantDb, termId);
  if (!term || term.status !== "active") return { success: false, error: "Hanya periode aktif yang bisa ditutup." };
  await tenantDb.db.update(tenantDb.schema.officerTerms).set({ status: "closed", updatedAt: new Date() })
    .where(eq(tenantDb.schema.officerTerms.id, term.id));
  refresh(slug);
  return { success: true };
}

/** Hanya Draf (belum pernah dipakai) — beserta divisi dan pengurusnya. */
export async function deleteDraftTermAction(slug: string, termId: string): Promise<Result> {
  if (!(await manager(slug))) return DENIED;
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const term = await getTerm(tenantDb, termId);
  if (!term || term.status !== "draft") return { success: false, error: "Hanya periode Draf yang bisa dihapus." };
  const [program] = await tdb.select({ id: schema.workPrograms.id }).from(schema.workPrograms)
    .where(eq(schema.workPrograms.termId, term.id)).limit(1);
  if (program) return { success: false, error: "Periode ini sudah punya program kerja — hapus programnya dulu." };
  try {
    await tdb.transaction(async (tx) => {
      await tx.delete(schema.officers).where(eq(schema.officers.termId, term.id));
      await tx.delete(schema.divisions).where(eq(schema.divisions.termId, term.id));
      await tx.delete(schema.officerTerms).where(eq(schema.officerTerms.id, term.id));
    });
  } catch {
    return { success: false, error: "Periode tidak bisa dihapus karena pengurusnya sudah tercantum di surat." };
  }
  refresh(slug);
  return { success: true };
}
