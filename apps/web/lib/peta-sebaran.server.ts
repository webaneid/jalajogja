import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  db, members, tenantMemberships, addresses, refRegencies,
  memberBusinesses, memberOwnedPesantren, memberProfessionals,
} from "@jalajogja/db";
import { PUBLIC_DIRECTORY_MEMBER_STATUSES } from "@/lib/membership-statuses";
import { inCabang } from "@/lib/member-cabang-scope.server";
import { resolveEkosistemModuleLabel, type EkosistemModulesConfig, type EkosistemModuleLabels } from "@/lib/ekosistem-modules";
import type { PetaLayer, PetaPoint } from "@/lib/peta-sebaran";
import { publicProfessional } from "@/lib/professional-visibility.server";

// Peta sebaran publik (docs/rencana-peta.md § 2): jumlah per kabupaten/kota, cakupan sama dengan
// computeMemberStatistics (tenant_memberships tenant ini; tenant "pusat" otomatis berisi semua anggota).

type Row = { id: number | null; name: string | null; lat: number | null; lng: number | null; count: number };

const columns = {
  id:    refRegencies.id,
  name:  refRegencies.name,
  lat:   refRegencies.latitude,
  lng:   refRegencies.longitude,
  count: sql<number>`count(*)::int`,
};
const group = [refRegencies.id, refRegencies.name, refRegencies.latitude, refRegencies.longitude] as const;
// Alamat luar negeri tidak dipetakan ke kabupaten mana pun
const domestic = (addressId: AnyPgColumn) =>
  and(eq(addresses.id, addressId), sql`${addresses.country} IS NULL`);

function toLayer(key: PetaLayer["key"], label: string, rows: Row[]): PetaLayer {
  const points: PetaPoint[] = [];
  let unmapped = 0;
  for (const r of rows) {
    if (r.id === null || r.name === null || r.lat === null || r.lng === null) unmapped += r.count;
    else points.push({ id: r.id, name: r.name, lat: r.lat, lng: r.lng, count: r.count });
  }
  points.sort((a, b) => b.count - a.count);
  return { key, label, points, unmapped };
}

export async function computePetaSebaran(
  tenantId: string,
  modules: EkosistemModulesConfig,
  moduleLabels: EkosistemModuleLabels,
  cabangId?: string,
): Promise<PetaLayer[]> {
  const scope = and(
    eq(tenantMemberships.tenantId, tenantId), inCabang(cabangId),
    inArray(tenantMemberships.status, [...PUBLIC_DIRECTORY_MEMBER_STATUSES]),
  );

  const anggota = db.select(columns).from(members)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), scope))
    .leftJoin(addresses, domestic(members.homeAddressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .groupBy(...group);

  const usaha = modules.usaha ? db.select(columns).from(memberBusinesses)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, memberBusinesses.memberId), scope))
    .leftJoin(addresses, domestic(memberBusinesses.addressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .where(eq(memberBusinesses.isActive, true))
    .groupBy(...group) : null;

  const pesantren = modules.pesantren ? db.select(columns).from(memberOwnedPesantren)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, memberOwnedPesantren.memberId), scope))
    .leftJoin(addresses, domestic(memberOwnedPesantren.addressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .groupBy(...group) : null;

  const profesional = modules.profesional ? db.select(columns).from(memberProfessionals)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, memberProfessionals.memberId), scope))
    .leftJoin(addresses, domestic(memberProfessionals.addressId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .where(publicProfessional())
    .groupBy(...group) : null;

  const [a, u, p, r] = await Promise.all([anggota, usaha, pesantren, profesional]);

  const layers = [toLayer("anggota", "Anggota", a)];
  if (u) layers.push(toLayer("usaha", resolveEkosistemModuleLabel("usaha", moduleLabels), u));
  if (p) layers.push(toLayer("pesantren", resolveEkosistemModuleLabel("pesantren", moduleLabels), p));
  if (r) layers.push(toLayer("profesional", resolveEkosistemModuleLabel("profesional", moduleLabels), r));
  return layers.filter((l) => l.points.length > 0);
}
