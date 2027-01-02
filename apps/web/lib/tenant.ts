import { cache } from "react";
import { hasDashboardAccess } from "@/lib/dashboard-access.server";
import { divisionPermissions } from "@/lib/division-access.server";
import { ensureTerms } from "@/lib/term-sync.server";
import { headers } from "next/headers";
import { auth } from "./auth";
import { db, createTenantDb, tenants } from "@jalajogja/db";
import type { Module } from "@/lib/permissions";
import { eq } from "drizzle-orm";

// Fitur dipajang tetapi tidak dipakai. Membukanya lagi = hapus dari daftar ini.
const READ_ONLY_MODULES: Partial<Record<string, Module[]>> = { pusat: ["toko"] };

// Cache per-request — panggil berkali-kali dalam satu request = satu query saja
export const getCurrentSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export type TenantAccessResult = {
  tenant: typeof tenants.$inferSelect;
  tenantUser: {
    id:           string;
    role:         string;
    memberId:     string | null;
    customRoleId: string | null;
    customRole:   { permissions: unknown } | null;
    readOnly?:    Module[];
  };
  userId: string;
};

// Ambil data tenant + role user dalam satu tenant — untuk dipakai di layout
// Return null jika: tidak login, tenant tidak ada, atau user tidak punya akses
export async function getTenantAccess(
  slug: string
): Promise<TenantAccessResult | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  // Cek tenant ada dan aktif
  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (!tenant || !tenant.isActive) return null;

  await ensureTerms(slug);

  // Cek user punya akses ke tenant ini
  const { db: tenantDb, schema } = createTenantDb(slug);
  const [tenantUser] = await tenantDb
    .select({
      id:           schema.users.id,
      role:         schema.users.role,
      memberId:     schema.users.memberId,
      customRoleId: schema.users.customRoleId,
    })
    .from(schema.users)
    .where(eq(schema.users.betterAuthUserId, session.user.id))
    .limit(1);

  if (!tenantUser) return null;
  if (!(await hasDashboardAccess({ db: tenantDb, schema }, { ...tenantUser, betterAuthUserId: session.user.id }))) return null;

  // Jika role = "custom", fetch permissions dari custom_roles
  let customRole: { permissions: unknown } | null = null;
  if (tenantUser.customRoleId) {
    const [cr] = await tenantDb
      .select({ permissions: schema.customRoles.permissions })
      .from(schema.customRoles)
      .where(eq(schema.customRoles.id, tenantUser.customRoleId))
      .limit(1);
    if (cr) customRole = { permissions: cr.permissions };
  }

  if (tenantUser.role === "divisi") {
    customRole = { permissions: await divisionPermissions({ db: tenantDb, schema }, tenantUser.memberId) };
  }

  return {
    tenant,
    tenantUser: { ...tenantUser, customRole, readOnly: READ_ONLY_MODULES[tenant.tenantType] },
    userId: session.user.id,
  };
}

// Cari tenant pertama yang dimiliki user — untuk dashboard-redirect
// PERINGATAN: query ini O(n) terhadap jumlah tenant — lihat Technical Debt di CLAUDE.md
// Dibatasi 100 tenant untuk menghindari query tak terbatas di fase pertama
export async function getFirstTenantForUser(): Promise<string | null> {
  const session = await getCurrentSession();
  if (!session?.user) return null;

  // TODO: ganti dengan index table saat tenant > 100
  // Lihat CLAUDE.md > Technical Debt > getFirstTenantForUser
  const allTenants = await db
    .select({ slug: tenants.slug })
    .from(tenants)
    .where(eq(tenants.isActive, true))
    .limit(100);

  for (const { slug } of allTenants) {
    const { db: tenantDb, schema } = createTenantDb(slug);
    const [found] = await tenantDb
      .select({ id: schema.users.id, role: schema.users.role, memberId: schema.users.memberId })
      .from(schema.users)
      .where(eq(schema.users.betterAuthUserId, session.user.id))
      .limit(1);

    // Hanya tenant milik orang ini yang diselaraskan saat ia masuk
    if (found) await ensureTerms(slug);
    if (found && await hasDashboardAccess({ db: tenantDb, schema }, { ...found, betterAuthUserId: session.user.id })) return slug;
  }

  return null;
}
