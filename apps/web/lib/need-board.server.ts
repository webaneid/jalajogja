import "server-only";

// Papan kebutuhan per tenant + tanda "baru" — docs/rencana-sinergi-anggota.md § 11.
// PEMANGGIL: tenantId dan memberId harus dari sesi/tenant tervalidasi, tidak pernah dari input.
import { sql, type SQL } from "drizzle-orm";
import { db } from "@jalajogja/db";
import { canonicalizeTerms, getTermLookup } from "@/lib/ecosystem-terms.server";

export const MAX_ACTIVE = 5;
export const MAX_PER_DAY = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Result = { success: true } | { success: false; error: string };
const fail = (error: string): Result => ({ success: false, error });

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

export type BoardPost = {
  id: string; title: string; body: string | null; terms: string[]; ownerName: string; year: number | null;
  mine: boolean; status: "active" | "closed" | "removed"; expired: boolean; createdAt: string; expiresAt: string;
  whatsapp: string | null; phone: string | null; email: string | null; reports: number; reportedByMe: boolean;
};

/** Kiriman aktif tenant; dengan `viewerId` juga kiriman milik sendiri yang sudah tidak aktif. */
export async function listPosts(tenantId: string, viewerId: string | null): Promise<BoardPost[]> {
  const viewer = viewerId ? sql`${viewerId}::uuid` : sql`NULL::uuid`;
  return query<BoardPost>(sql`
    SELECT p.id, p.title, p.body, p.terms, m.name AS "ownerName", m.graduation_year AS year,
      COALESCE(p.member_id = ${viewer}, false) AS mine, p.status, p.expires_at <= now() AS expired,
      p.created_at AS "createdAt", p.expires_at AS "expiresAt",
      CASE WHEN p.show_whatsapp THEN c.whatsapp END AS whatsapp,
      CASE WHEN p.show_phone THEN c.phone END AS phone,
      CASE WHEN p.show_email THEN c.email END AS email,
      (SELECT count(*)::int FROM public.need_post_reports r WHERE r.post_id = p.id) AS reports,
      EXISTS (SELECT 1 FROM public.need_post_reports r WHERE r.post_id = p.id AND r.member_id = ${viewer}) AS "reportedByMe"
    FROM public.need_posts p
    JOIN public.members m ON m.id = p.member_id
    LEFT JOIN public.contacts c ON c.id = m.contact_id
    WHERE p.tenant_id = ${tenantId}
      AND ((p.status = 'active' AND p.expires_at > now() AND ${memberOf(tenantId, sql`p.member_id`)})
           OR (p.member_id = ${viewer} AND p.created_at > now() - interval '90 days'))
    ORDER BY p.created_at DESC LIMIT 200`);
}

export async function getContactOptions(memberId: string) {
  const [row] = await query<{ whatsapp: string | null; phone: string | null; email: string | null }>(sql`
    SELECT c.whatsapp, c.phone, c.email FROM public.members m
    LEFT JOIN public.contacts c ON c.id = m.contact_id WHERE m.id = ${memberId}`);
  return { whatsapp: !!row?.whatsapp, phone: !!row?.phone, email: !!row?.email };
}

export type NewPost = { title: string; body?: string; terms: string[]; showWhatsapp: boolean; showPhone: boolean; showEmail: boolean };

const clean = (v: unknown, max: number, multiline = false) =>
  (typeof v === "string" ? v : "")
    .replace(multiline ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]+/g, " ")
    .trim().slice(0, max);

async function activeCount(tx: Pick<typeof db, "execute">, tenantId: string, memberId: string) {
  const [r] = Array.from((await tx.execute(sql`
    SELECT count(*) FILTER (WHERE status = 'active' AND expires_at > now())::int AS active,
           count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today
    FROM public.need_posts WHERE tenant_id = ${tenantId} AND member_id = ${memberId}`)) as unknown as Iterable<{ active: number; today: number }>);
  return r!;
}

export async function createPost(tenantId: string, memberId: string, input: NewPost): Promise<Result> {
  if (!(await isBoardMember(tenantId, memberId))) return fail("Hanya anggota organisasi ini.");
  const title = clean(input?.title, 80);
  const body = clean(input?.body, 500, true) || null;
  if (title.length < 5) return fail("Judul minimal 5 huruf.");
  // Potong dulu: canonicalizeTerms menambah istilah baru ke kamus global
  const rawTerms = (Array.isArray(input?.terms) ? input.terms : []).filter((t) => typeof t === "string" && t.trim()).slice(0, 3);
  if (!rawTerms.length) return fail("Pilih minimal satu istilah kebutuhan.");
  const has = await getContactOptions(memberId);
  const wa = input?.showWhatsapp === true && has.whatsapp;
  const phone = input?.showPhone === true && has.phone;
  const email = input?.showEmail === true && has.email;
  if (!wa && !phone && !email) return fail("Pilih minimal satu kontak yang bisa dihubungi.");

  // Cek batas sebelum menyentuh kamus; diulang di dalam transaksi terkunci
  const before = await activeCount(db, tenantId, memberId);
  const limit = (n: { active: number; today: number }) =>
    n.active >= MAX_ACTIVE ? fail(`Maksimal ${MAX_ACTIVE} kiriman aktif. Tutup yang sudah selesai dulu.`)
    : n.today >= MAX_PER_DAY ? fail("Terlalu banyak kiriman hari ini. Coba lagi besok.") : null;
  if (limit(before)) return limit(before)!;
  const terms = await canonicalizeTerms(rawTerms);
  if (!terms.length) return fail("Pilih minimal satu istilah kebutuhan.");

  return db.transaction(async (tx) => {
    // Kunci baris anggota: kiriman bersamaan tidak boleh melewati batas
    await tx.execute(sql`SELECT 1 FROM public.members WHERE id = ${memberId} FOR UPDATE`);
    const over = limit(await activeCount(tx, tenantId, memberId));
    if (over) return over;
    await tx.execute(sql`
      INSERT INTO public.need_posts (tenant_id, member_id, title, body, terms, show_whatsapp, show_phone, show_email, expires_at)
      VALUES (${tenantId}, ${memberId}, ${title}, ${body}, ${JSON.stringify(terms)}::jsonb, ${wa}, ${phone}, ${email},
              now() + interval '30 days')`);
    return { success: true } as Result;
  });
}

const notFound = fail("Kiriman tidak ditemukan.");

/** Tutup atau perpanjang kiriman MILIK SENDIRI. Yang diturunkan pengurus tidak bisa dihidupkan lagi. */
export async function changeOwnPost(tenantId: string, memberId: string, postId: string, action: "close" | "extend"): Promise<Result> {
  if (!UUID_RE.test(postId)) return notFound;
  if (action === "close") {
    const rows = await query(sql`UPDATE public.need_posts SET status = 'closed'
      WHERE id = ${postId} AND tenant_id = ${tenantId} AND member_id = ${memberId} AND status = 'active' RETURNING id`);
    return rows.length ? { success: true } : notFound;
  }
  if (!(await isBoardMember(tenantId, memberId))) return fail("Hanya anggota organisasi ini.");
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT 1 FROM public.members WHERE id = ${memberId} FOR UPDATE`);
    const [p] = Array.from((await tx.execute(sql`SELECT status = 'active' AND expires_at > now() AS live FROM public.need_posts
      WHERE id = ${postId} AND tenant_id = ${tenantId} AND member_id = ${memberId} AND status <> 'removed'`)) as unknown as Iterable<{ live: boolean }>);
    if (!p) return notFound;
    if (!p.live && (await activeCount(tx, tenantId, memberId)).active >= MAX_ACTIVE)
      return fail(`Maksimal ${MAX_ACTIVE} kiriman aktif.`);
    // Syarat status diulang: pengurus bisa menurunkan di sela SELECT dan UPDATE
    const done = Array.from((await tx.execute(sql`UPDATE public.need_posts SET status = 'active', expires_at = now() + interval '30 days'
      WHERE id = ${postId} AND status <> 'removed' RETURNING id`)) as unknown as Iterable<unknown>);
    return done.length ? ({ success: true } as Result) : notFound;
  });
}

export async function reportPost(tenantId: string, memberId: string, postId: string): Promise<Result> {
  if (!UUID_RE.test(postId)) return notFound;
  if (!(await isBoardMember(tenantId, memberId))) return fail("Hanya anggota organisasi ini.");
  await query(sql`INSERT INTO public.need_post_reports (post_id, member_id)
    SELECT id, ${memberId} FROM public.need_posts
    WHERE id = ${postId} AND tenant_id = ${tenantId} AND member_id <> ${memberId}
    ON CONFLICT DO NOTHING`);
  return { success: true };
}

/** Moderasi pengurus. PEMANGGIL wajib sudah memeriksa izin. */
export async function removePost(tenantId: string, postId: string): Promise<Result> {
  if (!UUID_RE.test(postId)) return notFound;
  const rows = await query(sql`UPDATE public.need_posts SET status = 'removed'
    WHERE id = ${postId} AND tenant_id = ${tenantId} RETURNING id`);
  return rows.length ? { success: true } : notFound;
}

// ─── Tanda "baru" ────────────────────────────────────────────────────────────

/** Semua entri (usaha/profesi/pesantren/pribadi) sebagai tawaran & kebutuhan. */
const ENTRIES = sql`
  SELECT member_id, offered_tags || business_fields AS offered, needed_tags AS needed, created_at FROM public.member_businesses WHERE is_active
  UNION ALL SELECT member_id, offered_tags || CASE WHEN offers_service IS FALSE THEN '[]'::jsonb ELSE jsonb_build_array(profession_type) END,
      needed_tags, created_at FROM public.member_professionals WHERE is_active
  UNION ALL SELECT member_id, offered_tags, needed_tags, created_at FROM public.member_owned_pesantren
  UNION ALL SELECT member_id, '[]'::jsonb, needed_tags, updated_at FROM public.member_needs`;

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

  // Kiriman papan hanya dihitung untuk anggota tenant ini
  const posts = offers.size && (await isBoardMember(tenantId, memberId)) ? await query<{ terms: string[] }>(sql`
    SELECT terms FROM public.need_posts p
    WHERE tenant_id = ${tenantId} AND member_id <> ${memberId} AND status = 'active' AND expires_at > now()
      AND created_at > ${seen.board.toISOString()}::timestamptz AND ${memberOf(tenantId, sql`p.member_id`)} LIMIT 500`) : [];
  const fresh = needs.size ? await query<Entry>(sql`
    SELECT offered FROM (${ENTRIES}) e
    WHERE member_id <> ${memberId} AND created_at > ${seen.match.toISOString()}::timestamptz
      AND EXISTS (SELECT 1 FROM public.tenant_memberships tm WHERE tm.member_id = e.member_id AND tm.status IN ('active','inactive'))
    LIMIT 1000`) : [];
  return {
    board: posts.filter((p) => canon(p.terms).some((t) => offers.has(t))).length,
    match: fresh.filter((e) => canon(e.offered).some((t) => needs.has(t))).length,
  };
}

// ─── Ringkasan pengurus (hanya angka) ────────────────────────────────────────

export type NeedSummary = { term: string; seekers: number; providers: number };

export async function getNeedSummary(tenantId: string): Promise<NeedSummary[]> {
  const lookup = await getTermLookup();
  const rows = await query<Entry & { memberId: string }>(sql`
    SELECT member_id AS "memberId", offered, needed FROM (
      ${ENTRIES}
      UNION ALL SELECT member_id, '[]'::jsonb, terms, created_at FROM public.need_posts
        WHERE tenant_id = ${tenantId} AND status = 'active' AND expires_at > now()
    ) e WHERE ${memberOf(tenantId, sql`e.member_id`)}`);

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
