import "server-only";

// Tanda "baru" + ringkasan kebutuhan per tenant — docs/rencana-sinergi-anggota.md § 11–12.
// Sumber tawaran/kebutuhan HANYA entri usaha/profesi/pesantren.
// PEMANGGIL: tenantId dan memberId harus dari sesi/tenant tervalidasi, tidak pernah dari input.
import { sql, type SQL } from "drizzle-orm";
import { db } from "@jalajogja/db";
import { getTermLookup } from "@/lib/ecosystem-terms.server";

async function query<T>(q: SQL): Promise<T[]> {
  return Array.from((await db.execute(q)) as unknown as Iterable<T>);
}

/** Keanggotaan yang berlaku di satu tenant (forum: tidak pending/ditolak/ditangguhkan). */
const memberOf = (tenantId: string, memberCol: SQL) => sql`EXISTS (
  SELECT 1 FROM public.tenant_memberships tm
  WHERE tm.member_id = ${memberCol} AND tm.tenant_id = ${tenantId}
    AND tm.status IN ('active','inactive') AND (tm.forum_status IS NULL OR tm.forum_status = 'active'))`;

export async function isBoardMember(tenantId: string, memberId: string): Promise<boolean> {
  return (await query(sql`SELECT 1 WHERE ${memberOf(tenantId, sql`${memberId}::uuid`)}`)).length > 0;
}

// ─── Tanda "baru" ────────────────────────────────────────────────────────────

/** Semua entri (usaha/profesi/pesantren). `visible` = kebutuhannya boleh dilihat/dihitung untuk orang lain. */
const ENTRIES = sql`
  SELECT member_id, offered_tags || business_fields AS offered, needed_tags AS needed, created_at, true AS visible
    FROM public.member_businesses WHERE is_active
  UNION ALL SELECT member_id, offered_tags || CASE WHEN offers_service IS FALSE THEN '[]'::jsonb ELSE jsonb_build_array(profession_type) END,
      needed_tags, created_at, offers_service IS NOT FALSE FROM public.member_professionals WHERE is_active
  UNION ALL SELECT member_id, offered_tags, needed_tags, created_at, true FROM public.member_owned_pesantren`;

type Entry = { offered: string[] | null; needed: string[] | null; createdAt: string };

async function termsCanon() {
  const lookup = await getTermLookup();
  return (list: (string | null)[] | null) =>
    (list ?? []).filter((v): v is string => !!v).map((v) => (lookup.get(v.toLowerCase()) ?? v).toLowerCase());
}

export async function getOfferedTerms(memberId: string): Promise<Set<string>> {
  const canon = await termsCanon();
  const mine = await query<Entry>(sql`SELECT offered, needed FROM (${ENTRIES}) e WHERE member_id = ${memberId}`);
  return new Set(mine.flatMap((e) => canon(e.offered)));
}

export async function getSeen(tenantId: string, memberId: string) {
  const [r] = await query<{ board: string; match: string }>(sql`
    SELECT COALESCE(s.board_seen_at, now() - interval '14 days') AS board,
           COALESCE(s.match_seen_at, now() - interval '14 days') AS match
    FROM (SELECT 1) x LEFT JOIN public.member_sinergi_seen s ON s.member_id = ${memberId} AND s.tenant_id = ${tenantId}`);
  return { board: new Date(r!.board), match: new Date(r!.match) };
}

export async function markSeen(tenantId: string, memberId: string, what: "board" | "match") {
  const col = what === "board" ? sql.raw("board_seen_at") : sql.raw("match_seen_at");
  await query(sql`INSERT INTO public.member_sinergi_seen (member_id, tenant_id, ${col}) VALUES (${memberId}, ${tenantId}, now())
    ON CONFLICT (member_id, tenant_id) DO UPDATE SET ${col} = now()`);
}

export async function countNew(tenantId: string, memberId: string): Promise<{ board: number; match: number }> {
  const [canon, seen] = [await termsCanon(), await getSeen(tenantId, memberId)];
  const mine = await query<Entry>(sql`SELECT offered, needed FROM (${ENTRIES}) e WHERE member_id = ${memberId}`);
  const offers = new Set(mine.flatMap((e) => canon(e.offered)));
  const needs = new Set(mine.flatMap((e) => canon(e.needed)));

  // Kebutuhan baru di organisasi ini yang bisa saya penuhi (hanya untuk anggota tenant)
  const posts = offers.size && (await isBoardMember(tenantId, memberId)) ? await query<Entry>(sql`
    SELECT needed FROM (${ENTRIES}) e
    WHERE visible AND member_id <> ${memberId} AND created_at > ${seen.board.toISOString()}::timestamptz
      AND ${memberOf(tenantId, sql`e.member_id`)} LIMIT 500`) : [];
  const fresh = needs.size ? await query<Entry>(sql`
    SELECT offered FROM (${ENTRIES}) e
    WHERE member_id <> ${memberId} AND created_at > ${seen.match.toISOString()}::timestamptz
      AND EXISTS (SELECT 1 FROM public.tenant_memberships tm WHERE tm.member_id = e.member_id AND tm.status IN ('active','inactive'))
    LIMIT 1000`) : [];
  return {
    board: posts.filter((p) => canon(p.needed).some((t) => offers.has(t))).length,
    match: fresh.filter((e) => canon(e.offered).some((t) => needs.has(t))).length,
  };
}

// ─── Ringkasan pengurus (hanya angka) ────────────────────────────────────────

export type NeedSummary = { term: string; seekers: number; providers: number };

export async function getNeedSummary(tenantId: string): Promise<NeedSummary[]> {
  const lookup = await getTermLookup();
  const rows = await query<Entry & { memberId: string }>(sql`
    SELECT member_id AS "memberId", offered, CASE WHEN visible THEN needed END AS needed
    FROM (${ENTRIES}) e WHERE ${memberOf(tenantId, sql`e.member_id`)}`);

  const names = new Map<string, string>();
  const seekers = new Map<string, Set<string>>();
  const providers = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, list: string[] | null, memberId: string) => {
    for (const raw of list ?? []) {
      if (!raw) continue;
      const name = lookup.get(raw.toLowerCase()) ?? raw;
      const key = name.toLowerCase();
      names.set(key, name);
      (map.get(key) ?? map.set(key, new Set()).get(key)!).add(memberId);
    }
  };
  for (const r of rows) { add(seekers, r.needed, r.memberId); add(providers, r.offered, r.memberId); }
  return [...seekers.entries()]
    .map(([key, s]) => ({ term: names.get(key)!, seekers: s.size, providers: providers.get(key)?.size ?? 0 }))
    .sort((a, b) => b.seekers - a.seekers || a.providers - b.providers || a.term.localeCompare(b.term))
    .slice(0, 20);
}
