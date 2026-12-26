import "server-only";

// Pencocokan tawaran ↔ kebutuhan lintas tenant — docs/rencana-sinergi-anggota.md § 8, ADR-0008.
// Pengecualian isolasi tenant HANYA untuk modul ini. Kontak dipilih di SQL: nomor/email yang tidak
// ber-flag publik tidak pernah keluar dari database.
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, tenantMemberships } from "@jalajogja/db";
import { PUBLIC_DIRECTORY_MEMBER_STATUSES } from "@/lib/membership-statuses";
import { getTermLookup } from "@/lib/ecosystem-terms.server";
import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";
import { LEGALITY_RULE, PESANTREN_RULES, PRODUCER_RULE, WEBSITE_RULE, type TermRule } from "@/lib/sinergi-rules";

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
  category: string | null; sector: string | null; legality: string | null; hasWebsite: boolean; hidden: string[] | null;
};

export type MatchCard = {
  id: string; memberId: string; mineNames?: string[];   // usaha/profesi/pesantren saya yang cocok
  key: string; source: Source; title: string; ownerName: string; year: number | null; period: string | null;
  place: string | null; terms: string[]; fromFieldOnly: boolean;
  whatsapp: string | null; phone: string | null; email: string | null;
};

export type SinergiResult = {
  myEntries: MyEntry[];         // usaha/profesi/pesantren saya (isi filter)
  allNeeds: string[];
  allOffers: string[];
  wantMine: MatchCard[];        // membutuhkan yang saya sediakan
  haveMine: MatchCard[];        // menyediakan yang saya butuhkan
  available: Record<Area, boolean>;
  suggestions: Suggestion[];
  hiddenCount: number;
  circle: {
    cards: MatchCard[];                 // terdekat dulu
    areas: CircleArea[]; area: CircleArea;
    groups: CircleGroup[]; group: CircleGroup | null;
    refs: MyEntry[]; ref: string;       // usaha/profesi saya sebagai acuan sektor/bidang; "" = semuanya
  };
};

export type MyEntry = { id: string; source: Exclude<Source, "pribadi">; title: string };

/** "Circle Anda": Circle Area (kepala filter), lalu boleh dipersempit ke satu sektor/bidang/marhalah. */
export const CIRCLE_AREAS = ["semua", "provinsi", "kabupaten", "kecamatan"] as const;
export const CIRCLE_GROUPS = ["sektor", "bidang", "marhalah"] as const;
export type CircleArea = (typeof CIRCLE_AREAS)[number];
export type CircleGroup = (typeof CIRCLE_GROUPS)[number];
export type CircleQuery = { area?: string; group?: string; ref?: string };

export type Suggestion = { key: string; title: string; reason: string; total: number; cards: MatchCard[] };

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
             business_fields AS fields, address_id, contact_id,
             category, legality, social_media_id, NULL::jsonb AS hidden, sector
        FROM public.member_businesses WHERE is_active
      UNION ALL
      SELECT 'profesional', id, member_id, profession_type, offered_tags, needed_tags,
             CASE WHEN offers_service IS FALSE THEN '[]'::jsonb ELSE jsonb_build_array(profession_type) END,
             address_id, contact_id, NULL, NULL, NULL, NULL, profession_category
        FROM public.member_professionals
       -- Tanpa jasa = data internal: hanya pemiliknya sendiri (kebutuhannya tetap dicarikan)
       WHERE is_active AND (offers_service IS NOT FALSE OR member_id = ${viewerId})
      UNION ALL
      SELECT 'pesantren', id, member_id, name, offered_tags, needed_tags, '[]'::jsonb, address_id, contact_id, NULL, NULL, NULL, NULL, NULL
        FROM public.member_owned_pesantren
      UNION ALL
      -- Hanya menyimpan saran yang disembunyikan; kebutuhan bersumber dari entri saja (rencana § 12)
      SELECT 'pribadi', member_id, member_id, NULL, '[]'::jsonb, '[]'::jsonb, '[]'::jsonb, NULL, NULL, NULL, NULL, NULL, hidden_rules, NULL
        FROM public.member_needs
    )
    SELECT s.source, s.id, s.member_id AS "memberId", COALESCE(s.title, m.name) AS title, m.name AS "ownerName",
           m.graduation_year AS year, m.graduation_period AS period,
           s.offered, s.needed, s.fields, s.category, s.sector, s.legality, s.hidden,
           COALESCE(btrim(sm.website), '') <> '' AS "hasWebsite",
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
    LEFT JOIN public.social_medias sm ON sm.id = s.social_media_id
    WHERE s.member_id = ${viewerId} OR EXISTS (
      SELECT 1 FROM public.tenant_memberships tm WHERE tm.member_id = m.id AND tm.status IN ('active','inactive'))
  `);
  return Array.from(rows as unknown as Iterable<Row>);
}

export async function getSinergi(
  viewerId: string, modules: EkosistemModulesConfig, area: Area, circleQuery: CircleQuery = {},
  /** `{source}-{id}` salah satu entri saya: hasil hanya untuk entri itu. Kosong = gabungan semuanya. */
  entryKey = "",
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

  const own = rows.filter((r) => r.memberId === viewerId);
  // Kunci yang bukan milik saya diabaikan; baris pribadi (saran tersembunyi) selalu ikut
  const picked = own.some((r) => r.source !== "pribadi" && `${r.source}-${r.id}` === entryKey);
  const mine = picked ? own.filter((r) => r.source === "pribadi" || `${r.source}-${r.id}` === entryKey) : own;
  const unique = (list: string[]) => [...new Map(list.map((v) => [v.toLowerCase(), v])).values()];
  const myEntries: MyEntry[] = own.flatMap((r) => r.source === "pribadi" || !modules[r.source] ? [] : [{
    id: r.id, source: r.source, title: r.title,
  }]);
  const allNeeds = unique(mine.flatMap((r) => canon(r.needed)));
  const allOffers = unique(mine.flatMap(offersOf));

  const places = [viewer, ...mine];
  const ids = (k: "districtId" | "regencyId" | "provinceId") =>
    new Set(places.map((p) => p?.[k]).filter((v): v is number => v != null));
  const myDistricts = ids("districtId"), myRegencies = ids("regencyId"), myProvinces = ids("provinceId");
  const sameAngkatan = (r: Row) =>
    !!viewer?.year && r.year === viewer.year
    // 1999 ada dua marhalah: yang periodenya kosong tidak ikut Awal maupun Akhir
    && (viewer.year !== 1999 || !viewer.period || r.period === viewer.period);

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

  const toCard = (r: Row, terms: string[], explicit: string[]): MatchCard => {
    const typed = new Set(explicit.map((v) => v.toLowerCase()));
    return {
      id: r.id, memberId: r.memberId, key: `${r.source}-${r.id}`, source: r.source, title: r.title, ownerName: r.ownerName, year: r.year, period: r.period,
      place: [r.districtName, r.regencyName].filter(Boolean).join(", ") || null,
      terms, fromFieldOnly: !terms.some((t) => typed.has(t.toLowerCase())),
      whatsapp: r.whatsapp, phone: r.phone, email: r.email,
    };
  };
  const byCloseness = (a: Row, b: Row) => score(b) - score(a) || a.title.localeCompare(b.title);

  /** Nama entri saya yang memuat salah satu istilah — supaya jelas cocoknya untuk usaha yang mana. */
  const mineWith = (terms: string[], termsOf: (r: Row) => string[]) => {
    const set = new Set(terms.map((v) => v.toLowerCase()));
    return unique(mine.filter((r) => r.source !== "pribadi" && termsOf(r).some((t) => set.has(t.toLowerCase()))).map((r) => r.title));
  };
  function match(wanted: string[], termsOf: (r: Row) => string[], explicit: (r: Row) => string[], from = others): MatchCard[] {
    const set = new Set(wanted.map((v) => v.toLowerCase()));
    return from
      .map((r) => ({ r, terms: unique(termsOf(r).filter((v) => set.has(v.toLowerCase()))) }))
      .filter((x) => x.terms.length > 0)
      .sort((a, b) => score(b.r) - score(a.r) || b.terms.length - a.terms.length || a.r.title.localeCompare(b.r.title))
      .map(({ r, terms }) => toCard(r, terms, explicit(r)));
  }
  const providers = (terms: string[], from = others) => match(terms, offersOf, (r) => canon(r.offered), from);

  // ── Saran berbasis aturan ──
  const hidden = new Set(mine.find((r) => r.source === "pribadi")?.hidden ?? []);
  const offering = new Set(allOffers.map((v) => v.toLowerCase()));
  const myBusinesses = modules.usaha ? mine.filter((r) => r.source === "usaha") : [];
  const names = (list: Row[]) => list.slice(0, 2).map((r) => r.title).join(", ") + (list.length > 2 ? " dan lainnya" : "");
  const candidates: { key: string; title: string; reason: string; cards: MatchCard[] }[] = [];
  const termRule = (rule: TermRule, reason: string) => {
    const terms = rule.terms.filter((t) => !offering.has(t.toLowerCase()));
    if (terms.length) candidates.push({ key: rule.key, title: rule.title, reason, cards: providers(terms) });
  };

  const noLegal = myBusinesses.filter((r) => r.legality === "Belum Memiliki Legalitas");
  if (noLegal.length) termRule(LEGALITY_RULE, `${names(noLegal)} belum berbadan hukum.`);
  const noSite = myBusinesses.filter((r) => !r.hasWebsite);
  if (noSite.length) termRule(WEBSITE_RULE, `${names(noSite)} belum mencantumkan website.`);
  const traders = myBusinesses.filter((r) => r.category === "Trading" || r.category === "Distributor");
  if (traders.length) {
    const fields = unique(traders.flatMap((r) => canon(r.fields)));
    candidates.push({
      ...PRODUCER_RULE, reason: `${names(traders)} bergerak di perdagangan/distribusi.`,
      cards: providers(fields, others.filter((r) => r.category === "Produsen")),
    });
  }
  const pesantrenMine = modules.pesantren ? mine.filter((r) => r.source === "pesantren") : [];
  if (pesantrenMine.length)
    for (const rule of PESANTREN_RULES) termRule(rule, `Untuk ${names(pesantrenMine)}.`);

  const withProviders = candidates.filter((c) => c.cards.length > 0);
  const suggestions: Suggestion[] = withProviders
    .filter((c) => !hidden.has(c.key))
    .map((c) => ({ ...c, total: c.cards.length, cards: c.cards.slice(0, 5) }));

  // ── Circle Anda (tidak mengikuti saringan daerah di atas) ──
  const lower = (v: string) => v.toLowerCase();
  const refs: MyEntry[] = own.flatMap((r) =>
    (r.source === "usaha" || r.source === "profesional") && modules[r.source] ? [{ id: r.id, source: r.source, title: r.title }] : []);
  const refKey = (r: { source: string; id: string }) => `${r.source}-${r.id}`;
  // Acuan: pilihan di bagian ini, kalau tidak ada ikut filter halaman; kunci asing diabaikan
  const ref = [circleQuery.ref, entryKey].find((k) => refs.some((e) => refKey(e) === k)) ?? "";
  const reference = own.filter((r) => (r.source === "usaha" || r.source === "profesional")
    && modules[r.source] && (!ref || refKey(r) === ref));
  // Usaha dibandingkan dengan usaha (sektor, bidang usaha), profesi dengan profesi (kategori, jenis)
  const sectorsOf = (r: Row) => (r.sector ? [`${r.source}:${lower(r.sector)}`] : []);
  const fieldsOf = (r: Row) =>
    (r.source === "profesional" ? [r.title] : canon(r.fields)).map((t) => `${r.source}:${lower(t)}`);
  const sameAs = (of: (r: Row) => string[]) => {
    const wanted = new Set(reference.flatMap(of));
    return wanted.size ? (r: Row) => of(r).some((v) => wanted.has(v)) : null;
  };
  const GROUP: Record<CircleGroup, ((r: Row) => boolean) | null> = {
    sektor: sameAs(sectorsOf), bidang: sameAs(fieldsOf), marhalah: viewer?.year ? sameAngkatan : null,
  };
  const INSIDE: Record<CircleArea, ((r: Row) => boolean) | null> = {
    semua: () => true,
    provinsi: myProvinces.size ? (r) => r.provinceId != null && myProvinces.has(r.provinceId) : null,
    kabupaten: myRegencies.size ? (r) => r.regencyId != null && myRegencies.has(r.regencyId) : null,
    kecamatan: myDistricts.size ? (r) => r.districtId != null && myDistricts.has(r.districtId) : null,
  };
  const areas = CIRCLE_AREAS.filter((a) => INSIDE[a]);
  const groups = CIRCLE_GROUPS.filter((g) => GROUP[g]);
  const group = groups.find((g) => g === circleQuery.group) ?? null;
  // Circle Area membatasi semua tombol di bawahnya; bawaannya semua data
  const circleArea = areas.find((a) => a === circleQuery.area) ?? "semua";
  const inside = INSIDE[circleArea]!;
  const sources = group === "sektor" || group === "bidang"
    ? new Set(reference.map((r) => r.source))
    : new Set<Source>(modules.usaha ? ["usaha"] : []);
  const circle = {
    areas, area: circleArea, groups, group, refs, ref,
    cards: rows
      .filter((r) => r.memberId !== viewerId && sources.has(r.source) && inside(r) && (!group || GROUP[group]!(r)))
      .sort(byCloseness)
      .map((r) => toCard(r, unique(offersOf(r)).slice(0, 3), canon(r.offered))),
  };

  return {
    myEntries, allNeeds, allOffers, suggestions, circle,
    hiddenCount: withProviders.filter((c) => hidden.has(c.key)).length,
    wantMine: match(allOffers, (r) => canon(r.needed), (r) => canon(r.needed))
      .map((c) => ({ ...c, mineNames: mineWith(c.terms, offersOf) })),
    haveMine: match(allNeeds, offersOf, (r) => canon(r.offered))
      .map((c) => ({ ...c, mineNames: mineWith(c.terms, (r) => canon(r.needed)) })),
    available: {
      all: true,
      district: myDistricts.size > 0,
      regency: myRegencies.size > 0,
      province: myProvinces.size > 0,
      angkatan: !!viewer?.year,
    },
  };
}

/**
 * Semua kebutuhan anggota satu organisasi, per usaha/profesi/pesantren — isi Papan Kebutuhan.
 * PEMANGGIL: tenantId dari tenant tervalidasi; viewerId dari sesi (null = tampilan pengurus).
 */
export async function getTenantNeeds(tenantId: string, viewerId: string | null, modules: EkosistemModulesConfig) {
  const nobody = "00000000-0000-0000-0000-000000000000";
  const [rows, lookup, inTenant] = await Promise.all([
    loadRows(viewerId ?? nobody),
    getTermLookup(),
    db.execute(sql`
      SELECT member_id AS "memberId" FROM public.tenant_memberships
      WHERE tenant_id = ${tenantId} AND status IN ('active','inactive') AND (forum_status IS NULL OR forum_status = 'active')`),
  ]);
  const members = new Set(Array.from(inTenant as unknown as Iterable<{ memberId: string }>).map((r) => r.memberId));
  // Profesional tanpa jasa milik sendiri ikut termuat untuk pencocokan, tapi tidak pernah tampil di papan
  const internal = new Set(Array.from((await db.execute(
    sql`SELECT id FROM public.member_professionals WHERE offers_service IS FALSE`)) as unknown as Iterable<{ id: string }>).map((r) => r.id));
  return rows
    .filter((r) => r.source !== "pribadi" && modules[r.source] && members.has(r.memberId) && !internal.has(r.id))
    .map((r) => ({
      id: r.id, key: `${r.source}-${r.id}`, memberId: r.memberId, mine: r.memberId === viewerId,
      source: r.source, title: r.title, ownerName: r.ownerName, year: r.year, period: r.period,
      place: [r.districtName, r.regencyName].filter(Boolean).join(", ") || null,
      terms: (r.needed ?? []).filter(Boolean).map((v) => lookup.get(v.toLowerCase()) ?? v), fromFieldOnly: false,
      whatsapp: r.whatsapp, phone: r.phone, email: r.email,
    }))
    .filter((c) => c.terms.length > 0)
    .sort((a, b) => a.title.localeCompare(b.title));
}

/** Anggota yang halaman detail usaha/profesi/pesantrennya bisa dibuka di organisasi ini (syarat halaman publik). */
export async function getViewableMemberIds(tenantId: string): Promise<Set<string>> {
  const rows = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships).where(and(
    eq(tenantMemberships.tenantId, tenantId),
    inArray(tenantMemberships.status, [...PUBLIC_DIRECTORY_MEMBER_STATUSES])));
  return new Set(rows.map((r) => r.id));
}
