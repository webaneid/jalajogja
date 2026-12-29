"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { createTerm, getTerm, listTerms, syncTerms } from "@/lib/officer-term.server";
import { covers, overlaps, todayWib } from "@/lib/term-dates";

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
  const access = await manager(slug);
  if (!access) return DENIED;
  const name = data.name?.trim().slice(0, 100);
  const endDate = data.endDate || null;
  if (!name) return { success: false, error: "Nama periode wajib diisi." };
  if (!endDate) return { success: false, error: "Tanggal selesai wajib diisi: periode berlaku menurut tanggalnya." };
  if (!ISO_DATE.test(data.startDate) || !ISO_DATE.test(endDate)) return { success: false, error: "Tanggal tidak valid." };
  if (endDate < data.startDate) return { success: false, error: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai." };

  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const current = data.id ? await getTerm(tenantDb, data.id) : null;
  if (data.id && !current) return { success: false, error: "Periode tidak ditemukan." };
  if (current && current.status !== "draft" && data.startDate > todayWib())
    return { success: false, error: "Periode yang sudah berjalan tidak bisa dipindah ke masa depan." };
  // Arsip menyimpan peran lama: memberlakukannya lagi menghidupkan akses, jadi hanya owner
  if (current?.status === "closed" && covers({ startDate: data.startDate, endDate }, todayWib()) && access.tenantUser.role !== "owner")
    return { success: false, error: "Hanya owner yang bisa memberlakukan kembali periode arsip." };
  const clash = (await listTerms(tenantDb)).find((t) => t.id !== current?.id && overlaps({ startDate: data.startDate, endDate }, t));
  if (clash) return { success: false, error: `Tanggalnya bertumpuk dengan "${clash.name}" (${clash.startDate} s.d. ${clash.endDate ?? "belum diisi"}). Perbaiki tanggal salah satunya.` };

  let id = current?.id ?? "";
  if (current) {
    await tdb.transaction(async (tx) => {
      await tx.update(schema.officerTerms).set({ name, startDate: data.startDate, endDate, updatedAt: new Date() })
        .where(eq(schema.officerTerms.id, current.id));
      // Masa jabatan yang mengikuti tanggal periode ikut bergeser
      const o = schema.officers;
      await tx.update(o).set({ periodStart: data.startDate })
        .where(and(eq(o.termId, current.id), eq(o.periodStart, current.startDate), eq(o.isActive, true)));
      await tx.update(o).set({ periodEnd: endDate })
        .where(and(eq(o.termId, current.id), current.endDate ? eq(o.periodEnd, current.endDate) : isNull(o.periodEnd), eq(o.isActive, true)));
    });
  } else {
    if (data.copyFromId && !(await getTerm(tenantDb, data.copyFromId))) return { success: false, error: "Periode sumber tidak ditemukan." };
    id = await createTerm(tenantDb, { name, startDate: data.startDate, endDate, copyFromId: data.copyFromId });
  }
  await syncTerms(slug);
  refresh(slug);
  return { success: true, id };
}

/** Akan Datang: beserta divisi dan pengurusnya. Arsip: hanya yang masih kosong (riwayat tidak dihapus). */
export async function deleteDraftTermAction(slug: string, termId: string): Promise<Result> {
  if (!(await manager(slug))) return DENIED;
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const term = await getTerm(tenantDb, termId);
  if (!term || term.status === "active") return { success: false, error: "Periode yang sedang berlaku tidak bisa dihapus." };
  if (term.status === "closed") {
    const [officer] = await tdb.select({ id: schema.officers.id }).from(schema.officers).where(eq(schema.officers.termId, term.id)).limit(1);
    const [staff] = await tdb.select({ id: schema.officerStaff.id }).from(schema.officerStaff).where(eq(schema.officerStaff.termId, term.id)).limit(1);
    const [named] = await tdb.select({ id: schema.officerHistory.id }).from(schema.officerHistory).where(eq(schema.officerHistory.termId, term.id)).limit(1);
    if (officer || staff || named) return { success: false, error: "Arsip yang sudah berisi pengurus atau staf tidak bisa dihapus." };
  }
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
