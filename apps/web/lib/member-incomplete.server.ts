import "server-only";
import { and, eq } from "drizzle-orm";
import { db, members, contacts, tenantMemberships } from "@jalajogja/db";
import { missingCoreFields } from "@/lib/member-eligibility";

/**
 * Anggota AKTIF tenant ini yang datanya belum lengkap — satu query untuk semua, aturannya sama
 * dengan label "Data Belum Lengkap" (checkMemberEligibility tanpa syarat direktori).
 * docs/arsitektur-anggota-upgrade.md § 13.
 */
export async function getIncompleteMemberIds(tenantId: string): Promise<string[]> {
  const rows = await db
    .select({
      id:                 members.id,
      gender:             members.gender,
      birthDate:          members.birthDate,
      graduationYear:     members.graduationYear,
      graduationPeriod:   members.graduationPeriod,
      professionId:       members.professionId,
      waliSantri:         members.waliSantri,
      primaryCabangRefId: members.primaryCabangRefId,
      domicileStatus:     members.domicileStatus,
      homeAddressId:      members.homeAddressId,
      phone:              contacts.phone,
      whatsapp:           contacts.whatsapp,
      email:              contacts.email,
    })
    .from(members)
    .innerJoin(tenantMemberships, and(
      eq(tenantMemberships.memberId, members.id),
      eq(tenantMemberships.tenantId, tenantId),
      eq(tenantMemberships.status, "active"),
    ))
    .leftJoin(contacts, eq(contacts.id, members.contactId));

  return rows.filter((r) => missingCoreFields(r, r).length > 0).map((r) => r.id);
}
