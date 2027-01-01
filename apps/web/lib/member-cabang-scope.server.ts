import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, members, tenantMemberships } from "@jalajogja/db";

/** Batasi query keanggotaan ke anggota satu PC IKPM (IKPM Pusat); tanpa id = tanpa batas. */
export const inCabang = (cabangId?: string) => cabangId
  ? inArray(tenantMemberships.memberId, db.select({ id: members.id }).from(members).where(eq(members.primaryCabangRefId, cabangId)))
  : undefined;
