import "server-only";
// Pembacaan dan penulisan pengumuman antar-organisasi. PEMANGGIL wajib sudah memeriksa izin.
import { and, desc, eq, gt, inArray, isNotNull, isNull, like, lte, or, sql } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import { hasReadAccess } from "@/lib/permissions";
import { sharedEvents } from "@/lib/event-synergy.server";
import { pendingLetters } from "@/lib/letter-send.server";
import { publicUrl } from "@/lib/minio";
import { EVENT_SOURCE, PLATFORM_SOURCE, REPORT_SOURCE, encodeOrgSource, targetsOrg, type OrgTarget } from "@/lib/org-audience";
import type { AnnouncementItem } from "@/lib/announcements.server";
import type { TenantAccessResult } from "@/lib/tenant";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function pusat() {
  const [row] = await db.select({ id: tenants.id, slug: tenants.slug, name: tenants.name }).from(tenants)
    .where(and(eq(tenants.tenantType, "pusat"), eq(tenants.isActive, true))).orderBy(tenants.createdAt).limit(1);
  return row ?? null;
}

/** Organisasi aktif untuk pilihan sasaran. */
export async function listTargetOrgs() {
  const rows = await db.select({ id: tenants.id, name: tenants.name, type: tenants.tenantType }).from(tenants)
    .where(eq(tenants.isActive, true)).orderBy(tenants.name);
  return rows.filter((r) => r.type !== "pusat").map((r) => ({ value: r.id, label: r.name }));
}

/** Yang ditujukan ke organisasi ini; `id` = hanya satu (halaman baca). */
type SharedEvent = NonNullable<ReturnType<Awaited<ReturnType<typeof sharedEvents>>["get"]>>;

async function visibleRows(access: TenantAccessResult, id?: string) {
  const from = await pusat();
  if (!from) return null;
  const { db: tdb, schema } = createTenantDb(from.slug);
  const a = schema.announcements;
  const now = new Date();
  const rows = await tdb.select({
    id: a.id, title: a.title, excerpt: a.excerpt, content: a.content, source: a.source, linkUrl: a.linkUrl,
    urgency: a.urgency, publishedAt: a.publishedAt, coverPath: schema.media.path, sourceId: a.sourceId,
  }).from(a)
    .leftJoin(schema.media, eq(schema.media.id, a.coverId))
    .where(and(
      like(a.source, "org%"), eq(a.status, "published"), isNotNull(a.publishedAt), lte(a.publishedAt, now),
      or(isNull(a.expiresAt), gt(a.expiresAt, now)),
      id ? eq(a.id, id) : undefined,
    ))
    .orderBy(sql`${a.urgency} = 'urgent' DESC`, desc(a.publishedAt))
    .limit(200);

  const isPusat = access.tenant.id === from.id;
  const report = isPusat && hasReadAccess(access.tenantUser, "laporan");
  const mine = rows.filter((r) => {
      if (r.source === REPORT_SOURCE) return report;
      // Kabar event: sesuai sasaran (termasuk Pusat), tidak kembali ke pengirimnya
      if (r.source!.startsWith(EVENT_SOURCE)) return !r.sourceId!.startsWith(`${access.tenant.id}:`) && targetsOrg(r.source!, access.tenant);
      // Kiriman Pusat tidak kembali ke Pusat; kiriman platform mengikuti sasarannya
      if (isPusat && !r.source!.startsWith(PLATFORM_SOURCE)) return false;
      return targetsOrg(r.source!, access.tenant);
  });
  const events = await sharedEvents(mine.flatMap((r) => (r.source!.startsWith(EVENT_SOURCE) ? [r.sourceId!] : [])));
  return {
    from, tdb, schema,
    // Event draft/batal/terhapus tidak tampil
    rows: mine.flatMap((r): (typeof r & { event: SharedEvent | null })[] => {
      if (!r.source!.startsWith(EVENT_SOURCE)) return [{ ...r, event: null }];
      const event = events.get(r.sourceId!);
      return event ? [{ ...r, event, title: `Event: ${event.title}`, excerpt: [event.when, event.place].filter(Boolean).join(" · ") }] : [];
    }).slice(0, 50),
  };
}

const sender = (source: string, pusatName: string) => (source.startsWith(PLATFORM_SOURCE) ? "Jalakarta" : pusatName);

/** Surat masuk yang belum diterima ikut di lonceng; tetap "belum dibaca" sampai diterima. */
async function letterItems(access: TenantAccessResult): Promise<AnnouncementItem[]> {
  return (await pendingLetters(access, access.tenant.slug)).map((l) => ({
    id: l.id, title: `Surat masuk: ${l.subject}`, excerpt: "Buka lalu tekan Terima Surat.", path: `/letters/masuk/${l.id}`,
    sender: l.sender, urgent: false, membersOnly: false, publishedAt: l.createdAt.toISOString(), coverUrl: null, read: false,
  }));
}

export async function listOrgInbox(access: TenantAccessResult, userId: string): Promise<AnnouncementItem[]> {
  return [...await letterItems(access), ...await announcementItems(access, userId)];
}

async function announcementItems(access: TenantAccessResult, userId: string): Promise<AnnouncementItem[]> {
  const v = await visibleRows(access);
  if (!v?.rows.length) return [];
  const r = v.schema.announcementReads;
  const done = new Set((await v.tdb.select({ id: r.announcementId }).from(r)
    .where(and(eq(r.userId, userId), inArray(r.announcementId, v.rows.map((x) => x.id))))).map((x) => x.id));
  return v.rows.map((x) => ({
    id: x.id, title: x.title, excerpt: x.excerpt, path: x.linkUrl ?? `/pengumuman/masuk/${x.id}`,
    sender: x.source === REPORT_SOURCE ? undefined : x.event?.orgName ?? sender(x.source!, v.from.name),
    urgent: x.urgency === "urgent", membersOnly: false, publishedAt: x.publishedAt!.toISOString(),
    coverUrl: x.coverPath ? publicUrl(v.from.slug, x.coverPath) : null, read: done.has(x.id),
  }));
}

export async function getOrgAnnouncement(access: TenantAccessResult, id: string) {
  if (!UUID.test(id)) return null;
  const v = await visibleRows(access, id);
  const row = v?.rows[0];
  if (!v || !row) return null;
  return {
    ...row, publishedAt: row.publishedAt!, sender: row.event?.orgName ?? sender(row.source!, v.from.name),
    pusatSlug: v.from.slug, coverUrl: row.coverPath ? publicUrl(v.from.slug, row.coverPath) : null,
  };
}

/** Hanya yang memang ditujukan ke organisasi ini yang bisa ditandai. */
export async function markOrgRead(access: TenantAccessResult, userId: string, ids: string[]) {
  const v = await visibleRows(access);
  const mine = v?.rows.filter((r) => ids.includes(r.id)) ?? [];
  if (v && mine.length) {
    await v.tdb.insert(v.schema.announcementReads).values(mine.map((r) => ({ announcementId: r.id, userId }))).onConflictDoNothing();
  }
}

// ─── Platform ────────────────────────────────────────────────────────────────

export async function createPlatformAnnouncement(input: { title: string; body: string; urgent: boolean; expiresOn: string } & OrgTarget) {
  const fail = (error: string) => ({ success: false as const, error });
  const title = String(input?.title ?? "").trim(), body = String(input?.body ?? "").trim();
  if (!title || title.length > 200) return fail("Judul wajib diisi, paling banyak 200 huruf.");
  if (!body || body.length > 5000) return fail("Isi wajib diisi, paling banyak 5.000 huruf.");
  const source = encodeOrgSource(PLATFORM_SOURCE, input);
  if (!source) return fail("Sasaran tidak sah.");
  const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(input.expiresOn ?? "") ? new Date(`${input.expiresOn}T23:59:59+07:00`) : null;
  const from = await pusat();
  if (!from) return fail("Organisasi IKPM Pusat belum ada.");
  const { db: tdb, schema } = createTenantDb(from.slug);
  const key = crypto.randomUUID();
  await tdb.insert(schema.announcements).values({
    slug: `a-${key.slice(0, 12)}`, title, excerpt: body, status: "published", audience: "members",
    urgency: input.urgent === true ? "urgent" : "normal", expiresAt, publishedAt: new Date(), source, sourceId: key,
  });
  return { success: true as const };
}

export async function listPlatformAnnouncements() {
  const from = await pusat();
  if (!from) return [];
  const { db: tdb, schema } = createTenantDb(from.slug);
  const a = schema.announcements, r = schema.announcementReads;
  return tdb.select({
    id: a.id, title: a.title, source: a.source, publishedAt: a.publishedAt, reads: sql<number>`count(${r.userId})::int`,
  }).from(a).leftJoin(r, eq(r.announcementId, a.id))
    .where(like(a.source, `${PLATFORM_SOURCE}%`))
    .groupBy(a.id).orderBy(desc(a.publishedAt)).limit(30);
}

export async function removePlatformAnnouncement(id: string) {
  const from = await pusat();
  if (!from || !UUID.test(id)) return;
  const { db: tdb, schema } = createTenantDb(from.slug);
  const a = schema.announcements;
  await tdb.delete(a).where(and(eq(a.id, id), like(a.source, `${PLATFORM_SOURCE}%`)));
}

// ─── Otomatis ────────────────────────────────────────────────────────────────

/** Kabar ke Pusat; dikirim ulang = muncul lagi sebagai belum dibaca. */
export async function announceReportSubmitted(p: { tenantId: string; tenantSlug: string; tenantName: string; year: number; sentBy: string }) {
  const from = await pusat();
  if (!from) return;
  const { db: tdb, schema } = createTenantDb(from.slug);
  const a = schema.announcements;
  const sourceId = `${p.tenantId}:${p.year}`;
  const fields = {
    title: `${p.tenantName} mengirim Laporan Tahunan ${p.year}`, excerpt: `Dikirim oleh ${p.sentBy}.`,
    linkUrl: `/laporan-diterima/${p.tenantSlug}`, status: "published" as const, audience: "members" as const, publishedAt: new Date(),
  };
  const [row] = await tdb.insert(a)
    .values({ ...fields, slug: `auto_laporan_${p.tenantId}_${p.year}`, source: REPORT_SOURCE, sourceId })
    .onConflictDoUpdate({ target: [a.source, a.sourceId], targetWhere: sql`source IS NOT NULL`, set: { ...fields, updatedAt: new Date() } })
    .returning({ id: a.id });
  if (row) await tdb.delete(schema.announcementReads).where(eq(schema.announcementReads.announcementId, row.id));
}
