import "server-only";

import { eq } from "drizzle-orm";
import { db, tenantMemberships, tenants } from "@jalajogja/db";
import { recordForumIntent } from "@/lib/onboarding.server";

/**
 * Daftarkan anggota ke tenant tempat mendaftar (idempotent). Dipakai daftar biasa dan daftar Google.
 * Forum SENGAJA dilewati — satu-satunya jalur resmi jadi anggota forum adalah `/gabung`
 * (docs/arsitektur-backbone-ikpm.md § "Alur Pendaftaran Forum v2").
 */
export async function joinTenantOnRegister(
  memberId: string, tenantId: string | null, tenantType: string | null,
  executor: Pick<typeof db, "insert"> = db,
) {
  if (!tenantId) return;
  if (tenantType === "forum") {
    // Daftar lewat forum = calon anggota forum (bukan keanggotaan)
    const [t] = await db.select({ slug: tenants.slug }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    if (t) await recordForumIntent(t.slug, memberId);
    return;
  }
  await executor.insert(tenantMemberships)
    .values({
      tenantId,
      memberId,
      status:        "active",
      joinedAt:      new Date().toISOString().split("T")[0],
      registeredVia: "self",
    })
    .onConflictDoNothing();
}
