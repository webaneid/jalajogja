"use server";

// IKPM Pusat mengelola daftar PC IKPM resmi (public.ref_ikpm_cabang, dipakai bersama /platform/cabang).
// Tidak ada hapus: menghapus akan mengosongkan pilihan PC IKPM semua anggotanya. "Mengurangi" = nonaktifkan.
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db, refIkpmCabang } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { isUuid } from "@/lib/activities";

const DENIED = { success: false as const, error: "Akses ditolak." };

async function gate(slug: string) {
  const access = await getTenantAccess(slug);
  return access && access.tenant.tenantType === "pusat" && canManageMembership(access.tenantUser) ? access : null;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "") || null;

export async function addCabangAction(slug: string, data: { nama: string; kode: string; kota: string; provinsi: string }) {
  if (!(await gate(slug))) return DENIED;
  const nama = clean(data?.nama, 120), kode = clean(data?.kode, 20)?.toUpperCase() ?? null;
  if (!nama) return { success: false as const, error: "Nama PC IKPM wajib diisi." };
  const [same] = await db.select({ id: refIkpmCabang.id }).from(refIkpmCabang)
    .where(sql`lower(${refIkpmCabang.nama}) = lower(${nama})`).limit(1);
  if (same) return { success: false as const, error: "Nama itu sudah ada (bila nonaktif, aktifkan kembali)." };
  try {
    await db.insert(refIkpmCabang).values({ nama, kode, kota: clean(data?.kota, 80), provinsi: clean(data?.provinsi, 80) });
  } catch (err) {
    if (/unique|duplicate/i.test((err as Error)?.message ?? "")) return { success: false as const, error: "Kode sudah dipakai." };
    console.error("[addCabangAction]", (err as { code?: string })?.code);
    return { success: false as const, error: "Gagal menyimpan." };
  }
  revalidatePath(`/app/${slug}/pc-ikpm`);
  return { success: true as const };
}

export async function setCabangActiveAction(slug: string, id: string, active: boolean) {
  if (!(await gate(slug)) || !isUuid(id)) return DENIED;
  await db.update(refIkpmCabang).set({ isActive: active === true, updatedAt: new Date() }).where(eq(refIkpmCabang.id, id));
  revalidatePath(`/app/${slug}/pc-ikpm`);
  return { success: true as const };
}
