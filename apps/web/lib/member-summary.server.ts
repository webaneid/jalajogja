import "server-only";

// Rincian tambahan untuk rangkuman di Dashboard Anggota (admin). PEMANGGIL wajib sudah memeriksa izin.
// Cakupan sama dengan computeMemberStatistics: keanggotaan active + inactive tenant ini.
// Omzet di sini hanya untuk admin — jangan dipakai halaman publik.
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  db, members, tenantMemberships, addresses, refProvinces, refRegencies, refProfessions, refIkpmCabang, memberBusinesses,
} from "@jalajogja/db";
import { PUBLIC_DIRECTORY_MEMBER_STATUSES } from "@/lib/membership-statuses";
import { inCabang } from "@/lib/member-cabang-scope.server";

export type Tally = { label: string | null; total: number };

const total = sql<number>`count(*)::int`;

export async function getMemberSummary(tenantId: string, cabangId?: string) {
  const scope = and(
    eq(tenantMemberships.tenantId, tenantId), inCabang(cabangId),
    inArray(tenantMemberships.status, [...PUBLIC_DIRECTORY_MEMBER_STATUSES]),
  );
  const activeBusiness = eq(memberBusinesses.isActive, true);
  // Alamat luar negeri dikumpulkan sendiri; alamat kosong = null ("Belum diisi")
  const province = sql<string | null>`case when ${addresses.country} is not null then 'Luar negeri' else ${refProvinces.name} end`;
  const regency  = sql<string | null>`case when ${addresses.country} is not null then 'Luar negeri' else ${refRegencies.name} end`;

  const byMember = <T extends typeof province>(column: T) =>
    db.select({ label: column, total }).from(members)
      .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), scope))
      .leftJoin(addresses,    eq(addresses.id,    members.homeAddressId))
      .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
      .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
      .groupBy(sql`1`)
      .orderBy(sql`count(*) desc`);

  const [provinces, regencies, cabang, professions, revenue, fields] = await Promise.all([
    byMember(province),
    byMember(regency),
    db.select({ label: refIkpmCabang.nama, total }).from(members)
      .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), scope))
      .leftJoin(refIkpmCabang, eq(refIkpmCabang.id, members.primaryCabangRefId))
      .groupBy(refIkpmCabang.nama)
      .orderBy(sql`count(*) desc`),
    db.select({ label: refProfessions.name, total }).from(members)
      .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), scope))
      .leftJoin(refProfessions, eq(refProfessions.id, members.professionId))
      .groupBy(refProfessions.name)
      .orderBy(sql`count(*) desc`),
    db.select({ label: memberBusinesses.revenue, total }).from(memberBusinesses)
      .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, memberBusinesses.memberId), scope))
      .where(activeBusiness)
      .groupBy(memberBusinesses.revenue),
    // Satu usaha bisa punya beberapa bidang — dihitung per bidang
    db.execute(sql`
      select f.label as label, count(*)::int as total
      from ${memberBusinesses}
      inner join ${tenantMemberships} on ${and(eq(tenantMemberships.memberId, memberBusinesses.memberId), scope)}
      cross join lateral jsonb_array_elements_text(${memberBusinesses.businessFields}) as f(label)
      where ${activeBusiness}
      group by f.label
      order by count(*) desc
    `),
  ]);

  return {
    provinces, regencies, cabang, professions, revenue,
    fields: Array.from(fields as unknown as Tally[]),
  };
}
