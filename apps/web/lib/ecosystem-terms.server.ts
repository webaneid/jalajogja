import "server-only";

// Kamus istilah sinergi — docs/rencana-sinergi-anggota.md § 7.
import { sql } from "drizzle-orm";
import { db, ecosystemTerms } from "@jalajogja/db";

const MAX_TERMS = 30;
const MAX_LENGTH = 60;

/** Huruf kecil (nama atau sinonim) → nama resmi. */
export async function getTermLookup(): Promise<Map<string, string>> {
  const rows = await db.select({ name: ecosystemTerms.name, synonyms: ecosystemTerms.synonyms }).from(ecosystemTerms);
  const lookup = new Map<string, string>();
  for (const r of rows) for (const s of r.synonyms) lookup.set(s.toLowerCase(), r.name);
  for (const r of rows) lookup.set(r.name.toLowerCase(), r.name); // nama resmi menang atas sinonim
  return lookup;
}

/** Tag dari form → nama resmi kamus (sinonim ikut dikenali). Istilah baru dicatat sebagai usulan. */
export async function canonicalizeTerms(input: unknown): Promise<string[]> {
  if (!Array.isArray(input)) return [];
  const clean = input
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.replace(/\s+/g, " ").trim().slice(0, MAX_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_TERMS);
  if (!clean.length) return [];

  const lookup = await getTermLookup();

  const out = new Map<string, string>();
  for (const value of clean) {
    let name = lookup.get(value.toLowerCase());
    if (!name) {
      name = value;
      await db.insert(ecosystemTerms).values({ name }).onConflictDoNothing();
      lookup.set(value.toLowerCase(), name);
    }
    out.set(name.toLowerCase(), name);
  }
  return [...out.values()];
}

export type TermOption = { name: string; group: string; synonyms: string[]; offers: number; needs: number };

let cache: { at: number; data: TermOption[] } | null = null;

/** Daftar saran + jumlah pemakaian (agregat saja). Usulan hanya tampil bila sedang dipakai. */
export async function listTerms(): Promise<TermOption[]> {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  const rows = await db.execute(sql`
    WITH used AS (
      SELECT jsonb_array_elements_text(offered_tags) AS v, 1 AS o, 0 AS n FROM public.member_businesses WHERE is_active
      UNION ALL SELECT jsonb_array_elements_text(needed_tags), 0, 1 FROM public.member_businesses WHERE is_active
      UNION ALL SELECT jsonb_array_elements_text(offered_tags), 1, 0 FROM public.member_professionals WHERE is_active AND offers_service IS NOT FALSE
      UNION ALL SELECT jsonb_array_elements_text(needed_tags), 0, 1 FROM public.member_professionals WHERE is_active AND offers_service IS NOT FALSE
      UNION ALL SELECT jsonb_array_elements_text(offered_tags), 1, 0 FROM public.member_owned_pesantren
      UNION ALL SELECT jsonb_array_elements_text(needed_tags), 0, 1 FROM public.member_owned_pesantren
      UNION ALL SELECT jsonb_array_elements_text(needed_tags), 0, 1 FROM public.member_needs
    ), agg AS (SELECT lower(v) AS k, sum(o)::int AS offers, sum(n)::int AS needs FROM used GROUP BY 1)
    SELECT t.name, t.group_name AS "group", t.synonyms,
           COALESCE(a.offers, 0) AS offers, COALESCE(a.needs, 0) AS needs
    FROM public.ecosystem_terms t LEFT JOIN agg a ON a.k = lower(t.name)
    WHERE t.status = 'resmi' OR a.k IS NOT NULL
    ORDER BY t.group_name, t.name
  `);
  const data = Array.from(rows as unknown as Iterable<TermOption>);
  cache = { at: Date.now(), data };
  return data;
}
