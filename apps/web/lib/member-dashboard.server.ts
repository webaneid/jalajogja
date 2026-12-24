import "server-only";

// Angka Dashboard Anggota. PEMANGGIL wajib sudah memeriksa izin atas tenant ini.
import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import {
  db, members, contacts, tenantMemberships, memberBusinesses, memberOwnedPesantren, memberProfessionals,
} from "@jalajogja/db";
import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";

export async function getMemberDashboard(tenantId: string, pendingIds: string[], modules: EkosistemModulesConfig) {
  // Semua angka di bawah = anggota resmi (pendaftar pending tidak dihitung)
  const official = and(
    eq(tenantMemberships.tenantId, tenantId),
    pendingIds.length ? notInArray(tenantMemberships.memberId, pendingIds) : undefined,
  );

  const [[sum], angkatan, latest, ...directory] = await Promise.all([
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

  return { sum, angkatan, latest, directory };
}
