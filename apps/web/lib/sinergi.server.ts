import "server-only";

// Pencocokan tawaran ↔ kebutuhan lintas tenant — docs/rencana-sinergi-anggota.md § 8, ADR-0008.
// Pengecualian isolasi tenant HANYA untuk modul ini. Kontak dipilih di SQL: nomor/email yang tidak
// ber-flag publik tidak pernah keluar dari database.
import { sql } from "drizzle-orm";
import { db } from "@jalajogja/db";
import { getTermLookup } from "@/lib/ecosystem-terms.server";
import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";

export type Area = "all" | "district" | "regency" | "province" | "angkatan";
export const AREAS: Area[] = ["all", "district", "regency", "province", "angkatan"];

type Source = "usaha" | "profesional" | "pesantren" | "pribadi";

type Row = {
  source: Source; id: string; memberId: string; title: string; ownerName: string;
  year: number | null; period: string | null;
  offered: string[] | null; needed: string[] | null; fields: string[] | null;
  districtId: number | null; regencyId: number | null; provinceId: number | null;
  districtName: string | null; regencyName: string | null;
  whatsapp: string | null; phone: string | null; email: string | null;
};

export type MatchCard = {
  key: string; source: Source; title: string; ownerName: string; year: number | null;
  place: string | null; terms: string[]; fromFieldOnly: boolean;
  whatsapp: string | null; phone: string | null; email: string | null;
};

export type SinergiResult = {
  myNeeds: string[];            // kebutuhan pribadi (bisa diubah di halaman)
  allNeeds: string[];           // + kebutuhan dari entri saya
  allOffers: string[];
  wantMine: MatchCard[];        // membutuhkan yang saya sediakan
  haveMine: MatchCard[];        // menyediakan yang saya butuhkan
  available: Record<Area, boolean>;
};

/** Anggota boleh membuka sinergi bila punya keanggotaan active/inactive di minimal satu tenant. */
export async function isSinergiMember(memberId: string): Promise<boolean> {
  const rows = await db.execute(sql`
    SELECT 1 FROM public.tenant_memberships
    WHERE member_id = ${memberId} AND status IN ('active','inactive') LIMIT 1`);
  return Array.from(rows as unknown as Iterable<unknown>).length > 0;
}

async function loadRows(viewerId: string): Promise<Row[]> {
  const rows = await db.execute(sql`
    WITH src AS (
      SELECT 'usaha' AS source, id, member_id, name AS title, offered_tags AS offered, needed_tags AS needed,
             business_fields AS fields, address_id, contact_id
        FROM public.member_businesses WHERE is_active
      UNION ALL
      SELECT 'profesional', id, member_id, profession_type, offered_tags, needed_tags,
             jsonb_build_array(profession_type), address_id, contact_id
        FROM public.member_professionals WHERE is_active
      UNION ALL
      SELECT 'pesantren', id, member_id, name, offered_tags, needed_tags, '[]'::jsonb, address_id, contact_id
        FROM public.member_owned_pesantren
      UNION ALL
      SELECT 'pribadi', member_id, member_id, NULL, '[]'::jsonb, needed_tags, '[]'::jsonb, NULL, NULL
        FROM public.member_needs
    )
    SELECT s.source, s.id, s.member_id AS "memberId", COALESCE(s.title, m.name) AS title, m.name AS "ownerName",
           m.graduation_year AS year, m.graduation_period AS period,
           s.offered, s.needed, s.fields,
           a.district_id AS "districtId", a.regency_id AS "regencyId", a.province_id AS "provinceId",
           d.name AS "districtName", r.name AS "regencyName",
           COALESCE(CASE WHEN c.is_whatsapp_public THEN c.whatsapp END, CASE WHEN mc.is_whatsapp_public THEN mc.whatsapp END) AS whatsapp,
           COALESCE(CASE WHEN c.is_phone_public THEN c.phone END, CASE WHEN mc.is_phone_public THEN mc.phone END) AS phone,
           COALESCE(CASE WHEN c.is_email_public THEN c.email END, CASE WHEN mc.is_email_public THEN mc.email END) AS email
    FROM src s
    JOIN public.members m ON m.id = s.member_id
    LEFT JOIN public.addresses a ON a.id = COALESCE(s.address_id, m.home_address_id)
    LEFT JOIN public.ref_districts d ON d.id = a.district_id
    LEFT JOIN public.ref_regencies r ON r.id = a.regency_id
    LEFT JOIN public.contacts c ON c.id = s.contact_id
    LEFT JOIN public.contacts mc ON mc.id = m.contact_id
    WHERE s.member_id = ${viewerId} OR EXISTS (
      SELECT 1 FROM public.tenant_memberships tm WHERE tm.member_id = m.id AND tm.status IN ('active','inactive'))
  `);
  return Array.from(rows as unknown as Iterable<Row>);
}

export async function getSinergi(
  viewerId: string, modules: EkosistemModulesConfig, area: Area,
): Promise<SinergiResult> {
  const [rows, lookup, me] = await Promise.all([
    loadRows(viewerId),
    getTermLookup(),
    db.execute(sql`
      SELECT m.graduation_year AS year, m.graduation_period AS period,
             a.district_id AS "districtId", a.regency_id AS "regencyId", a.province_id AS "provinceId"
      FROM public.members m LEFT JOIN public.addresses a ON a.id = m.home_address_id
      WHERE m.id = ${viewerId}`),
  ]);
  const viewer = Array.from(me as unknown as Iterable<Pick<Row, "year" | "period" | "districtId" | "regencyId" | "provinceId">>)[0];

  const canon = (list: string[] | null) =>
    (list ?? []).filter(Boolean).map((v) => lookup.get(v.toLowerCase()) ?? v);
  const offersOf = (r: Row) => [...canon(r.offered), ...canon(r.fields)];

  const mine = rows.filter((r) => r.memberId === viewerId);
  const unique = (list: string[]) => [...new Map(list.map((v) => [v.toLowerCase(), v])).values()];
  const myNeeds = canon(mine.find((r) => r.source === "pribadi")?.needed ?? []);
  const allNeeds = unique(mine.flatMap((r) => canon(r.needed)));
  const allOffers = unique(mine.flatMap(offersOf));

  const places = [viewer, ...mine];
  const ids = (k: "districtId" | "regencyId" | "provinceId") =>
    new Set(places.map((p) => p?.[k]).filter((v): v is number => v != null));
  const myDistricts = ids("districtId"), myRegencies = ids("regencyId"), myProvinces = ids("provinceId");
  const sameAngkatan = (r: Row) =>
    !!viewer?.year && r.year === viewer.year && (!viewer.period || !r.period || r.period === viewer.period);

  const inArea = (r: Row) =>
    area === "all" ? true
    : area === "district" ? r.districtId != null && myDistricts.has(r.districtId)
    : area === "regency" ? r.regencyId != null && myRegencies.has(r.regencyId)
    : area === "province" ? r.provinceId != null && myProvinces.has(r.provinceId)
    : sameAngkatan(r);

  const score = (r: Row) =>
    (r.districtId != null && myDistricts.has(r.districtId) ? 3
      : r.regencyId != null && myRegencies.has(r.regencyId) ? 2
      : r.provinceId != null && myProvinces.has(r.provinceId) ? 1 : 0) + (sameAngkatan(r) ? 0.5 : 0);

  const others = rows.filter((r) =>
    r.memberId !== viewerId && (r.source === "pribadi" || modules[r.source]) && inArea(r));

  function match(wanted: string[], termsOf: (r: Row) => string[], explicit: (r: Row) => string[]): MatchCard[] {
    const set = new Set(wanted.map((v) => v.toLowerCase()));
    return others
      .map((r) => ({ r, terms: unique(termsOf(r).filter((v) => set.has(v.toLowerCase()))) }))
      .filter((x) => x.terms.length > 0)
      .sort((a, b) => score(b.r) - score(a.r) || b.terms.length - a.terms.length || a.r.title.localeCompare(b.r.title))
      .map(({ r, terms }) => {
        const typed = new Set(explicit(r).map((v) => v.toLowerCase()));
        return {
          key: `${r.source}-${r.id}`, source: r.source, title: r.title, ownerName: r.ownerName, year: r.year,
          place: [r.districtName, r.regencyName].filter(Boolean).join(", ") || null,
          terms, fromFieldOnly: !terms.some((t) => typed.has(t.toLowerCase())),
          whatsapp: r.whatsapp, phone: r.phone, email: r.email,
        };
      });
  }

  return {
    myNeeds, allNeeds, allOffers,
    wantMine: match(allOffers, (r) => canon(r.needed), (r) => canon(r.needed)),
    haveMine: match(allNeeds, offersOf, (r) => canon(r.offered)),
    available: {
      all: true,
      district: myDistricts.size > 0,
      regency: myRegencies.size > 0,
      province: myProvinces.size > 0,
      angkatan: !!viewer?.year,
    },
  };
}
