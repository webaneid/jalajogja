import "server-only";
import { eq, or, sql, type SQL } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";

// SATU aturan "pendaftaran ini milik akun yang sedang masuk" — menentukan siapa boleh melihat data
// peserta, tagihan, dan QR check-in. Email hanya dihitung bila sudah TERVERIFIKASI: siapa pun bisa
// mendaftar akun / mengisi profil dengan email orang lain.
export function ownedRegistrationWhere(
  schema: ReturnType<typeof createTenantDb>["schema"],
  who: { memberId: string | null; profileId: string | null; email?: string | null; emailVerified?: boolean },
): SQL | null {
  const conditions: SQL[] = [];
  if (who.memberId)  conditions.push(eq(schema.eventRegistrations.memberId, who.memberId));
  if (who.profileId) conditions.push(eq(schema.eventRegistrations.profileId, who.profileId));
  if (who.emailVerified && who.email)
    conditions.push(sql`lower(${schema.eventRegistrations.attendeeEmail}) = ${who.email.toLowerCase()}`);
  return conditions.length ? or(...conditions)! : null;
}
