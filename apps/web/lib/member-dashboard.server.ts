import "server-only";

// Angka Dashboard Anggota. PEMANGGIL wajib sudah memeriksa izin atas tenant ini.
import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import {
  db, members, contacts, tenantMemberships, memberBusinesses, memberOwnedPesantren, memberProfessionals,
} from "@jalajogja/db";
import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";
import { inCabang } from "@/lib/member-cabang-scope.server";
import { growthSeries } from "@/lib/trend-series";
import { numberPeriodKey } from "@/lib/member-number-period";
import type { ForumMembershipNumberFormat } from "@/lib/forum-membership-number";

export async function getMemberDashboard(
  tenantId: string, pendingIds: string[], modules: EkosistemModulesConfig,
  forum: boolean, forumFormat: ForumMembershipNumberFormat | null, cabangId?: string,
) {
  // Semua angka di bawah = anggota resmi (pendaftar pending tidak dihitung)
  const official = and(
    eq(tenantMemberships.tenantId, tenantId), inCabang(cabangId),
    pendingIds.length ? notInArray(tenantMemberships.memberId, pendingIds) : undefined,
  );

  const [[sum], angkatan, latest, joined, ...directory] = await Promise.all([
    db.select({
      total:     sql<number>`count(*)::int`,
      unclaimed: sql<number>`count(*) filter (where ${members.betterAuthUserId} is null)::int`,
      recent:    sql<number>`count(*) filter (where ${tenantMemberships.createdAt} > now() - interval '30 days')::int`,
      noPhone:   sql<number>`count(*) filter (where coalesce(${contacts.phone}, ${contacts.whatsapp}) is null)::int`,
      noAddress: sql<number>`count(*) filter (where ${members.homeAddressId} is null)::int`,
    })
      .from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .where(official),
    db.select({ year: members.graduationYear, n: sql<number>`count(*)::int` })
      .from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .where(official)
      .groupBy(members.graduationYear)
      .orderBy(desc(members.graduationYear)),
    db.select({ id: members.id, name: members.name, createdAt: tenantMemberships.createdAt })
      .from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .where(official)
      .orderBy(desc(tenantMemberships.createdAt))
      .limit(5),
    // Pemegang nomor induk (sudah klaim akun atau belum), dasar grafik kenaikan
    db.select({
      number:    forum ? tenantMemberships.membershipNumber : members.memberNumber,
      joinMonth: sql<string>`to_char(coalesce(${tenantMemberships.joinedAt}, (${tenantMemberships.createdAt} at time zone 'Asia/Jakarta')::date), 'YYYY-MM')`,
    })
      .from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .where(and(eq(tenantMemberships.tenantId, tenantId), inCabang(cabangId))),
    ...([
      ["usaha", memberBusinesses], ["pesantren", memberOwnedPesantren], ["profesional", memberProfessionals],
    ] as const).filter(([key]) => modules[key]).map(async ([key, table]) => {
      const [row] = await db.select({ n: sql<number>`count(*)::int`, owners: sql<number>`count(distinct ${table.memberId})::int` })
        .from(table)
        .innerJoin(tenantMemberships, eq(tenantMemberships.memberId, table.memberId))
        .where(official);
      return { key, ...row };
    }),
  ]);

    // Forum yang tidak memakai penomoran: semua anggota resmi dihitung menurut tanggal masuk
  const numbered = joined.filter((r) => r.number);
  const useNumbers = !forum || numbered.length > 0;
  const rows = useNumbers
    ? numbered.map((r) => ({ month: numberPeriodKey(r.number!, r.joinMonth, forumFormat), a: 1, b: 0 }))
    : joined.map((r) => ({ month: r.joinMonth, a: 1, b: 0 }));
  const growth = growthSeries(rows);
  const unnumbered = useNumbers ? joined.length - numbered.length : 0;

  return { sum, angkatan, latest, directory, growth, unnumbered };
}
