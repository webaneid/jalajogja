import "server-only";
// Filter organisasi di menu Anggota IKPM Pusat (docs/rencana-tenant-pusat.md). Hanya membaca schema public:
// daftar yang terlihat sama dengan daftar anggota organisasi itu sendiri.
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, refIkpmCabang, tenants } from "@jalajogja/db";
import { isUuid } from "@/lib/activities";

const TYPES = ["cabang", "forum", "marhalah"] as const;
const LABEL: Record<string, string> = { cabang: "PC IKPM", forum: "Forum", marhalah: "Marhalah" };

export async function listOrgOptions() {
  const rows = await db.select({ slug: tenants.slug, name: tenants.name, type: tenants.tenantType }).from(tenants)
    .where(and(eq(tenants.isActive, true), inArray(tenants.tenantType, [...TYPES]))).orderBy(asc(tenants.name));
  return rows.map((r) => ({ value: r.slug, label: `${r.name} (${LABEL[r.type]})` }));
}

/** Organisasi yang boleh disaring oleh `viewer`. null = bukan Pusat, atau slug tidak dikenal. */
export async function resolveOrg(viewerType: string, orgSlug: string) {
  if (viewerType !== "pusat" || !orgSlug) return null;
  const [row] = await db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name, tenantType: tenants.tenantType })
    .from(tenants)
    .where(and(eq(tenants.slug, orgSlug), eq(tenants.isActive, true), inArray(tenants.tenantType, [...TYPES]))).limit(1);
  return row ?? null;
}

/** Pilihan filter PC IKPM; yang nonaktif tetap ada karena masih bisa dipakai data anggota lama. */
export async function listCabangOptions() {
  const rows = await db.select({ id: refIkpmCabang.id, nama: refIkpmCabang.nama, active: refIkpmCabang.isActive })
    .from(refIkpmCabang).orderBy(asc(refIkpmCabang.nama));
  return rows.map((r) => ({ value: r.id, label: r.active ? r.nama : `${r.nama} (nonaktif)` }));
}

/** Id PC IKPM yang boleh dipakai menyaring; "" = tanpa filter. */
export const cabangFilter = (viewerType: string, value: string) => (viewerType === "pusat" && isUuid(value) ? value : "");
