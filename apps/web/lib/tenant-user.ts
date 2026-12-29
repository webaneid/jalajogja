// Pengguna dashboard yang aksesnya dicabut TIDAK dihapus (ADR-0012): baris tetap jadi "pembuat" catatan lama.
import { ne, sql } from "drizzle-orm";
import type { TenantDb } from "@jalajogja/db";

export const REVOKED_ROLE = "nonaktif";

/** Syarat untuk query yang berarti "masih punya akses". */
export const activeUser = (schema: TenantDb["schema"]) => ne(schema.users.role, REVOKED_ROLE);

export async function revokeUser(tdb: TenantDb["db"], schema: TenantDb["schema"], id: string) {
  await tdb.update(schema.users)
    .set({ role: REVOKED_ROLE, customRoleId: null, updatedAt: new Date() })
    .where(sql`${schema.users.id} = ${id} and ${schema.users.role} <> 'owner'`);
}

/** Beri akses: baris baru, atau hidupkan lagi baris yang dicabut. Baris yang masih aktif tidak ditimpa. */
export async function grantUser(
  tdb: TenantDb["db"], schema: TenantDb["schema"], values: TenantDb["schema"]["users"]["$inferInsert"],
): Promise<string | null> {
  const { betterAuthUserId, ...rest } = values;
  const [row] = await tdb.insert(schema.users).values({ betterAuthUserId, ...rest })
    .onConflictDoUpdate({
      target: schema.users.betterAuthUserId,
      set: { ...rest, customRoleId: rest.customRoleId ?? null, updatedAt: new Date() },
      setWhere: sql`${schema.users.role} = ${REVOKED_ROLE}`,
    })
    .returning({ id: schema.users.id });
  return row?.id ?? null;
}
