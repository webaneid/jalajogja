import "server-only";

import { db, tenantMemberships } from "@jalajogja/db";

/**
 * Daftarkan anggota ke tenant tempat mendaftar (idempotent). Dipakai daftar biasa dan daftar Google.
 * Forum SENGAJA dilewati — satu-satunya jalur resmi jadi anggota forum adalah `/gabung`
 * (docs/arsitektur-backbone-ikpm.md § "Alur Pendaftaran Forum v2").
 */
export async function joinTenantOnRegister(
  memberId: string, tenantId: string | null, tenantType: string | null,
  executor: Pick<typeof db, "insert"> = db,
) {
  if (!tenantId || tenantType === "forum") return;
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
