import "server-only";

// Pengumuman tenant (docs/rencana-pengumuman.md). SEMUA pembacaan untuk front-end lewat sini supaya
// isi "khusus anggota" disaring di satu tempat. Pemanggil wajib sudah memastikan tenant aktif.

import { hasDashboardAccess } from "@/lib/dashboard-access.server";
import { currentOfficer } from "@/lib/officer-term.server";
import { and, desc, eq, gt, inArray, isNotNull, isNull, lte, notLike, or, sql } from "drizzle-orm";
import { createTenantDb, db, members } from "@jalajogja/db";
import type { AnnouncementAudience, AnnouncementUrgency } from "@jalajogja/db";
import { isTenantMember } from "@/lib/tenant-membership.server";
import { publicUrl } from "@/lib/minio";

export type Viewer = { userId: string | null; isMember: boolean };
export type TenantRef = { id: string; slug: string; tenantType: string | null };

/** Anggota sah tenant, atau pengurusnya. Akun publik dan anggota organisasi lain = bukan. */
export async function resolveViewer(tenant: TenantRef, userId: string | null): Promise<Viewer> {
  if (!userId) return { userId: null, isMember: false };
  const { db: tdb, schema } = createTenantDb(tenant.slug);
  const [staff] = await tdb.select({ id: schema.users.id, role: schema.users.role, memberId: schema.users.memberId })
    .from(schema.users).where(eq(schema.users.betterAuthUserId, userId)).limit(1);
  if (staff && (await hasDashboardAccess({ db: tdb, schema }, { ...staff, betterAuthUserId: userId }))) return { userId, isMember: true };
  const [member] = await db.select({ id: members.id }).from(members)
    .where(eq(members.betterAuthUserId, userId)).limit(1);
  return { userId, isMember: !!member && (await isTenantMember(member.id, tenant)) };
}

function visible(tenantSlug: string, viewer: Viewer) {
  const a = createTenantDb(tenantSlug).schema.announcements;
  const now = new Date();
  return and(
    eq(a.status, "published"),
    or(isNull(a.source), notLike(a.source, "org%")),   // antar-organisasi: dashboard saja
    isNotNull(a.publishedAt),
    lte(a.publishedAt, now),
    or(isNull(a.expiresAt), gt(a.expiresAt, now)),
    viewer.isMember ? undefined : eq(a.audience, "public"),
  );
}

export type AnnouncementItem = {
  id: string;
  title: string;
  excerpt: string | null;
  path: string;          // tanpa prefix tenant
  sender?: string;       // pengirim (pengumuman antar-organisasi)
  urgent: boolean;
  membersOnly: boolean;
  publishedAt: string;
  coverUrl: string | null;
  read: boolean;         // selalu false untuk pengunjung (status baca mereka di peramban)
};

export async function listAnnouncements(tenantSlug: string, viewer: Viewer, limit = 20): Promise<AnnouncementItem[]> {
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const a = schema.announcements;
  const rows = await tdb
    .select({
      id: a.id, slug: a.slug, title: a.title, excerpt: a.excerpt, linkUrl: a.linkUrl, urgency: a.urgency,
      audience: a.audience, publishedAt: a.publishedAt, coverPath: schema.media.path,
    })
    .from(a)
    .leftJoin(schema.media, eq(schema.media.id, a.coverId))
    .where(visible(tenantSlug, viewer))
    .orderBy(sql`${a.urgency} = 'urgent' DESC`, desc(a.publishedAt))
    .limit(limit);

  const read = new Set<string>();
  if (viewer.userId && rows.length) {
    const r = schema.announcementReads;
    const done = await tdb.select({ id: r.announcementId }).from(r)
      .where(and(eq(r.userId, viewer.userId), inArray(r.announcementId, rows.map((x) => x.id))));
    done.forEach((x) => read.add(x.id));
  }

  return rows.map((x) => ({
    id: x.id,
    title: x.title,
    excerpt: x.excerpt,
    path: x.linkUrl ?? `/pengumuman/${x.slug}`,
    urgent: x.urgency === "urgent",
    membersOnly: x.audience === "members",
    publishedAt: x.publishedAt!.toISOString(),
    coverUrl: x.coverPath ? publicUrl(tenantSlug, x.coverPath) : null,
    read: read.has(x.id),
  }));
}

/** null = tidak ada, sudah lewat, atau bukan untuk pembaca ini (tidak dibedakan supaya judul tidak bocor). */
export async function getAnnouncement(tenantSlug: string, announcementSlug: string, viewer: Viewer) {
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const a = schema.announcements;
  const [row] = await tdb
    .select({
      id: a.id, title: a.title, excerpt: a.excerpt, content: a.content, urgency: a.urgency,
      audience: a.audience, publishedAt: a.publishedAt, authorId: a.authorId, coverPath: schema.media.path,
    })
    .from(a)
    .leftJoin(schema.media, eq(schema.media.id, a.coverId))
    .where(and(eq(a.slug, announcementSlug), visible(tenantSlug, viewer)))
    .limit(1);
  if (!row) return null;

  let division: string | null = null;
  if (row.authorId) {
    const [d] = await tdb
      .select({ name: schema.divisions.name })
      .from(schema.officers)
      .innerJoin(schema.divisions, eq(schema.divisions.id, schema.officers.divisionId))
      .where(and(eq(schema.officers.userId, row.authorId), currentOfficer(createTenantDb(tenantSlug))))
      .limit(1);
    division = d?.name ?? null;
  }
  return { ...row, content: withoutStyledEmbeds(row.content), coverUrl: row.coverPath ? publicUrl(tenantSlug, row.coverPath) : null, division };
}

// Penulis pengumuman bisa divisi/bendahara (tanpa hak website). HTML sematan yang membawa style/class
// bisa dipakai menutup layar dengan tautan palsu → dibuang; renderer menampilkan tautannya saja.
// Sematan polos (mis. iframe YouTube) tetap tampil.
export function withoutStyledEmbeds(content: string | null): string | null {
  if (!content) return content;
  try {
    const walk = (node: { type?: string; attrs?: Record<string, unknown>; content?: unknown[] }) => {
      const html = node.attrs?.html;
      if (node.type === "embedBlock" && html && (typeof html !== "string" || /(style|class)\s*=/i.test(html))) {
        node.attrs!.html = "";
      }
      if (Array.isArray(node.content)) node.content.forEach((c) => walk(c as never));
    };
    const doc = JSON.parse(content);
    walk(doc);
    return JSON.stringify(doc);
  } catch {
    return content; // bukan JSON: renderer meng-escape seluruhnya
  }
}

/** Hanya pengumuman yang memang terlihat oleh pembaca yang bisa ditandai. */
export async function markRead(tenantSlug: string, viewer: Viewer, ids: string[]): Promise<void> {
  if (!viewer.userId || ids.length === 0) return;
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const a = schema.announcements;
  const rows = await tdb.select({ id: a.id }).from(a)
    .where(and(inArray(a.id, ids), visible(tenantSlug, viewer)));
  if (!rows.length) return;
  await tdb.insert(schema.announcementReads)
    .values(rows.map((r) => ({ announcementId: r.id, userId: viewer.userId! })))
    .onConflictDoNothing();
}

// ─── Mesin untuk modul lain ──────────────────────────────────────────────────

export type SourceAnnouncement = {
  source: string;        // nama modul, mis. "program_sinergi"
  sourceId: string;
  title: string;
  excerpt?: string | null;
  linkPath: string;      // path di dalam tenant, mis. "/program/pesantren"
  audience?: AnnouncementAudience;
  urgency?: AnnouncementUrgency;
  expiresAt?: Date | null;
};

/** Buat/perbarui pengumuman milik modul lain. Status baca yang sudah ada tidak direset. */
export async function publishSourceAnnouncement(tenantSlug: string, p: SourceAnnouncement): Promise<void> {
  if (!/^\/(?!\/)[a-z0-9/_-]*$/i.test(p.linkPath)) throw new Error("linkPath harus path di dalam tenant");
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const a = schema.announcements;
  const fields = {
    title: p.title, excerpt: p.excerpt ?? null, linkUrl: p.linkPath, status: "published" as const,
    audience: p.audience ?? "members", urgency: p.urgency ?? "normal", expiresAt: p.expiresAt ?? null,
  };
  await tdb.insert(a)
    .values({ ...fields, // "_" tidak pernah dihasilkan generateSlug → tidak bentrok dengan pengumuman buatan manual
      slug: `auto_${p.source}_${p.sourceId}`.toLowerCase().replace(/[^a-z0-9_-]+/g, "-"),
      source: p.source, sourceId: p.sourceId, publishedAt: new Date() })
    .onConflictDoUpdate({
      target: [a.source, a.sourceId],
      targetWhere: sql`source IS NOT NULL`,
      set: { ...fields, updatedAt: new Date() },
    });
}

export async function removeSourceAnnouncement(tenantSlug: string, source: string, sourceId: string): Promise<void> {
  const { db: tdb, schema } = createTenantDb(tenantSlug);
  const a = schema.announcements;
  await tdb.delete(a).where(and(eq(a.source, source), eq(a.sourceId, sourceId)));
}
