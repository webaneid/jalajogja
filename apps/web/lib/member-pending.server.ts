import "server-only";

// "Anggota Pending": daftar sendiri lewat URL tenant dan belum resmi (docs/arsitektur-anggota-upgrade.md § 10).
// Import dan input admin selalu dianggap sudah anggota.

import { cache } from "react";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { db, tenantMemberships, createTenantDb } from "@jalajogja/db";
import { checkMemberEligibility, MEMBER_ELIGIBILITY_LABELS } from "@/lib/member-eligibility";
import { getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";
import { enabledModuleList } from "@/lib/ekosistem-modules";

export type PendingMember = { id: string; missing: string[] };

export const getPendingMembers = cache(async (tenantId: string, tenantType: string, slug: string): Promise<PendingMember[]> => {
  const self = and(eq(tenantMemberships.tenantId, tenantId), eq(tenantMemberships.registeredVia, "self"));

  // Forum: belum punya nomor DAN belum aktif (menunggu persetujuan / ditolak)
  if (tenantType === "forum") {
    const rows = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
      .where(and(self, isNull(tenantMemberships.membershipNumber),
        or(isNull(tenantMemberships.forumStatus), ne(tenantMemberships.forumStatus, "active"))));
    return rows.map((r) => ({ id: r.id, missing: [] }));
  }

  // Cabang/marhalah: belum memenuhi standar kelengkapan tenant — dihitung, tidak disimpan
  const rows = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships).where(self);
  if (!rows.length) return [];
  const modules = enabledModuleList(await getEnabledEkosistemModules(createTenantDb(slug)));
  const pending: PendingMember[] = [];
  for (let i = 0; i < rows.length; i += 10) {
    await Promise.all(rows.slice(i, i + 10).map(async ({ id }) => {
      const r = await checkMemberEligibility(id, modules);
      if (!r.eligible) pending.push({ id, missing: r.missing.map((f) => MEMBER_ELIGIBILITY_LABELS[f]) });
    }));
  }
  return pending;
});
