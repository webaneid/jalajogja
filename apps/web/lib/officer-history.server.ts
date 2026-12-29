import "server-only";
import { asc, eq } from "drizzle-orm";
import { createTenantDb, deleteSetting, upsertSetting } from "@jalajogja/db";
import { canManageMembership, type TenantUserForPermission as TenantUser } from "@/lib/permissions";
import { getTerm } from "@/lib/officer-term.server";
import { canonicalUuid } from "@/lib/officer-term";
import { isSafeExternalUrl } from "@/lib/safe-url";
import { todayWib } from "@/lib/term-dates";
import { FOUNDED_YEAR_KEY } from "@/lib/officer-history";

export type HistoryInput = { id?: string; termId: string; name: string; position: string; photoUrl: string | null; sortOrder: number };
type Result = { success: true } | { success: false; error: string };
const DENIED: Result = { success: false, error: "Hanya owner, ketua, atau sekretaris yang bisa mencatat pengurus lama." };

export async function listHistory(slug: string, termId: string) {
  const { db, schema } = createTenantDb(slug);
  return db.select().from(schema.officerHistory).where(eq(schema.officerHistory.termId, termId))
    .orderBy(asc(schema.officerHistory.sortOrder), asc(schema.officerHistory.createdAt));
}

export async function saveHistory(slug: string, actor: TenantUser, input: HistoryInput): Promise<Result> {
  if (!canManageMembership(actor)) return DENIED;
  const name = String(input.name ?? "").trim(), position = String(input.position ?? "").trim();
  if (!name || !position) return { success: false, error: "Nama dan jabatan wajib diisi." };
  if (name.length > 150 || position.length > 150) return { success: false, error: "Nama atau jabatan terlalu panjang." };
  const photoUrl = String(input.photoUrl ?? "").trim() || null;
  if (photoUrl && (photoUrl.length > 1000 || !isSafeExternalUrl(photoUrl))) return { success: false, error: "Alamat foto tidak valid." };
  const sortOrder = Number.isInteger(input.sortOrder) && input.sortOrder >= 0 && input.sortOrder < 10000 ? input.sortOrder : 0;
  const termId = canonicalUuid(input.termId), id = input.id ? canonicalUuid(input.id) : null;
  if (!termId || id === undefined) return { success: false, error: "Data tidak valid." };

  const tenantDb = createTenantDb(slug);
  const { db, schema } = tenantDb;
  const term = await getTerm(tenantDb, termId);
  if (!term) return { success: false, error: "Periode tidak ditemukan." };
  const values = { name, position, photoUrl, sortOrder, updatedAt: new Date() };
  if (id) {
    const done = await db.update(schema.officerHistory).set(values).where(eq(schema.officerHistory.id, id)).returning({ id: schema.officerHistory.id });
    return done.length ? { success: true } : { success: false, error: "Data tidak ditemukan." };
  }
  if (term.status !== "closed") return { success: false, error: "Pencatatan nama saja hanya untuk periode arsip." };
  await db.insert(schema.officerHistory).values({ ...values, termId });
  return { success: true };
}

export async function deleteHistory(slug: string, actor: TenantUser, historyId: string): Promise<Result> {
  if (!canManageMembership(actor)) return DENIED;
  const id = canonicalUuid(historyId);
  if (!id) return { success: false, error: "Data tidak valid." };
  const { db, schema } = createTenantDb(slug);
  await db.delete(schema.officerHistory).where(eq(schema.officerHistory.id, id));
  return { success: true };
}

export async function saveFoundedYear(slug: string, actor: TenantUser, year: number | null): Promise<Result> {
  if (!canManageMembership(actor)) return DENIED;
  if (year !== null && (!Number.isInteger(year) || year < 1900 || year > Number(todayWib().slice(0, 4))))
    return { success: false, error: "Tahun berdiri tidak valid." };
  if (year === null) await deleteSetting(createTenantDb(slug), FOUNDED_YEAR_KEY, "general");
  else await upsertSetting(createTenantDb(slug), FOUNDED_YEAR_KEY, "general", year);
  return { success: true };
}
