"use server";

// Admin Pengumuman (docs/rencana-pengumuman.md § 4). Izin: modul "pengumuman"; "own" = milik sendiri.
// Urgent (popup) hanya owner/ketua/sekretaris — termasuk mengubah/menghapus yang sudah urgent.

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { createTenantDb, ANNOUNCEMENT_AUDIENCES, ANNOUNCEMENT_URGENCIES } from "@jalajogja/db";
import type { AnnouncementAudience, AnnouncementUrgency, ContentStatus } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canWrite } from "@/lib/permissions";
import { canAddressOrgs, canModifyAnnouncement, canPublishUrgent, canRemoveAnnouncement } from "@/lib/announcement-rules";
import { generateSlug } from "@/lib/seo";
import { ORG_SOURCE, encodeOrgSource, type OrgTarget } from "@/lib/org-audience";
import { markOrgRead } from "@/lib/org-announcements.server";
import { getCurrentSession } from "@/lib/tenant";

export type AnnouncementFormData = {
  title: string;
  slug: string;
  excerpt: string;
  content: string | null;
  coverId: string | null;
  status: ContentStatus;
  audience: AnnouncementAudience;
  urgency: AnnouncementUrgency;
  expiresAt: string | null;   // ISO
  orgTarget?: OrgTarget | null; // diisi = untuk organisasi lain (IKPM Pusat)
};

type Result = { success: true; id: string } | { success: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DENIED = { success: false as const, error: "Akses ditolak." };

export async function saveAnnouncementAction(slug: string, id: string | null, data: AnnouncementFormData): Promise<Result> {
  const access = await getTenantAccess(slug);
  if (!access || !canWrite(access.tenantUser, "pengumuman")) return DENIED;
  const privileged = canPublishUrgent(access.tenantUser);

  const title = String(data.title ?? "").trim();
  if (!title) return { success: false, error: "Judul wajib diisi." };
  if (title.length > 200) return { success: false, error: "Judul maksimal 200 karakter." };
  const content = typeof data.content === "string" ? data.content : null;
  if (content && content.length > 500_000) return { success: false, error: "Isi pengumuman terlalu panjang." };
  if (!["draft", "published", "archived"].includes(data.status)) return DENIED;
  if (!ANNOUNCEMENT_AUDIENCES.includes(data.audience) || !ANNOUNCEMENT_URGENCIES.includes(data.urgency)) return DENIED;
  if (data.urgency === "urgent" && !privileged)
    return { success: false, error: "Pengumuman urgent hanya bisa dibuat ketua, sekretaris, atau owner." };
  const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { success: false, error: "Tanggal berlaku tidak valid." };

  let orgSource: string | null = null;
  if (data.orgTarget) {
    if (access.tenant.tenantType !== "pusat" || !canAddressOrgs(access.tenantUser)) return DENIED;
    orgSource = encodeOrgSource(ORG_SOURCE, data.orgTarget);
    if (!orgSource) return { success: false, error: "Pilih minimal satu organisasi." };
  }

  const { db, schema } = createTenantDb(slug);
  const a = schema.announcements;

  let existing: { slug: string; authorId: string | null; urgency: string; source: string | null; publishedAt: Date | null } | undefined;
  if (id) {
    if (!UUID.test(id)) return DENIED;
    [existing] = await db.select({ slug: a.slug, authorId: a.authorId, urgency: a.urgency, source: a.source, publishedAt: a.publishedAt })
      .from(a).where(eq(a.id, id)).limit(1);
    if (!existing) return { success: false, error: "Pengumuman tidak ditemukan." };
    if (existing.source && !existing.source.startsWith(ORG_SOURCE)) return { success: false, error: "Pengumuman otomatis diubah dari modul asalnya." };
    if (!canModifyAnnouncement(access.tenantUser, existing))
      return { success: false, error: "Anda tidak boleh mengubah pengumuman ini." };
  }

  let coverId: string | null = null;
  if (data.coverId && UUID.test(data.coverId)) {
    const [m] = await db.select({ id: schema.media.id }).from(schema.media).where(eq(schema.media.id, data.coverId)).limit(1);
    coverId = m?.id ?? null;
  }

  // Khusus anggota: alamat acak, supaya judul tidak terbaca dari tautan, log, atau analitik
  const audience = orgSource ? "members" : data.audience;
  let finalSlug = audience === "members"
    ? (existing?.slug.startsWith("a-") ? existing.slug : `a-${crypto.randomUUID().slice(0, 12)}`)
    : generateSlug(String(data.slug || title)).slice(0, 180) || "pengumuman";
  const [dup] = await db.select({ id: a.id }).from(a)
    .where(id ? and(eq(a.slug, finalSlug), ne(a.id, id)) : eq(a.slug, finalSlug)).limit(1);
  if (dup) finalSlug = `${finalSlug}-${crypto.randomUUID().slice(0, 6)}`;

  const values = {
    title, slug: finalSlug,
    excerpt: String(data.excerpt ?? "").trim().slice(0, 500) || null,
    content, coverId, status: data.status, audience, urgency: data.urgency, expiresAt, source: orgSource,
    publishedAt: data.status === "published" ? (existing?.publishedAt ?? new Date()) : null,
    updatedAt: new Date(),
  };

  let savedId = id;
  if (id) {
    await db.update(a).set({ ...values, sourceId: orgSource ? id : null }).where(eq(a.id, id));
  } else {
    const [row] = await db.insert(a).values({ ...values, sourceId: orgSource ? crypto.randomUUID() : null, authorId: access.tenantUser.id }).returning({ id: a.id });
    savedId = row!.id;
  }
  revalidatePath(`/app/${slug}/pengumuman`);
  return { success: true, id: savedId! };
}

export async function deleteAnnouncementAction(slug: string, id: string): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access || !canWrite(access.tenantUser, "pengumuman") || !UUID.test(id)) return DENIED;
  const { db, schema } = createTenantDb(slug);
  const a = schema.announcements;
  const [row] = await db.select({ authorId: a.authorId, urgency: a.urgency, source: a.source }).from(a).where(eq(a.id, id)).limit(1);
  if (!row) return { success: false, error: "Pengumuman tidak ditemukan." };
  if (row.source && !row.source.startsWith(ORG_SOURCE)) return { success: false, error: "Pengumuman otomatis dihapus dari modul asalnya." };
  if (!canRemoveAnnouncement(access.tenantUser, row)) return DENIED;
  await db.delete(a).where(eq(a.id, id));
  revalidatePath(`/app/${slug}/pengumuman`);
  return { success: true };
}

/** Halaman baca dashboard: membuka = sudah dibaca. */
export async function markOrgReadAction(slug: string, id: string) {
  const [access, session] = await Promise.all([getTenantAccess(slug), getCurrentSession()]);
  if (access && session?.user && UUID.test(id)) await markOrgRead(access, session.user.id, [id]);
}
