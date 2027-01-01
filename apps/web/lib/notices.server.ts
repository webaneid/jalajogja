import "server-only";
// Notifikasi dashboard antar-organisasi. PEMANGGIL wajib sudah memeriksa izin pengirim/penerima.
import { and, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, noticeReads, notices, tenants } from "@jalajogja/db";
import { isUuid } from "@/lib/activities";
import { hasReadAccess, type Module } from "@/lib/permissions";
import { ORG_TYPES, type NoticeInput } from "@/lib/notice-options";
import type { TenantAccessResult } from "@/lib/tenant";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const has = (value: string) => sql`${notices.targets} @> ${JSON.stringify([value])}::jsonb`;

/** Notifikasi yang ditujukan ke organisasi ini dan boleh dilihat pengguna ini, terbaru dulu. */
export async function getInbox(access: TenantAccessResult, userId: string) {
  const { id, tenantType } = access.tenant;
  const rows = await db.select({
    id: notices.id, senderName: notices.senderName, title: notices.title, body: notices.body, link: notices.link,
    module: notices.module, important: notices.important, createdAt: notices.createdAt, readAt: noticeReads.readAt,
  }).from(notices)
    .leftJoin(noticeReads, and(eq(noticeReads.noticeId, notices.id), eq(noticeReads.userId, userId)))
    .where(and(
      or(isNull(notices.senderTenantId), ne(notices.senderTenantId, id)),
      or(isNull(notices.expiresOn), sql`${notices.expiresOn} >= ${today()}`),
      or(
        eq(notices.audience, "all"),
        and(eq(notices.audience, "types"), has(tenantType)),
        and(eq(notices.audience, "tenants"), has(id)),
      ),
    ))
    .orderBy(desc(notices.createdAt))
    .limit(100);
  return rows.filter((r) => !r.module || hasReadAccess(access.tenantUser, r.module as Module));
}

export async function markAllRead(access: TenantAccessResult, userId: string) {
  const unread = (await getInbox(access, userId)).filter((n) => !n.readAt);
  if (unread.length) await db.insert(noticeReads).values(unread.map((n) => ({ noticeId: n.id, userId }))).onConflictDoNothing();
  return unread.length;
}

/** Simpan pengumuman dari orang. `sender.tenantId` null = platform. */
export async function createNotice(sender: { tenantId: string | null; name: string }, input: NoticeInput) {
  const fail = (error: string) => ({ success: false as const, error });
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (!title || title.length > 150) return fail("Judul wajib diisi, paling banyak 150 huruf.");
  if (!body || body.length > 5000) return fail("Isi wajib diisi, paling banyak 5.000 huruf.");
  const expiresOn = typeof input.expiresOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.expiresOn) ? input.expiresOn : null;
  if (expiresOn && expiresOn < today()) return fail("Tanggal berlaku sudah lewat.");

  let audience: "all" | "types" | "tenants" = "all";
  let targets: string[] = [];
  if (input.target === "tenants") {
    const ids = (Array.isArray(input.tenantIds) ? input.tenantIds : []).filter(isUuid).slice(0, 500);
    const found = ids.length ? await db.select({ id: tenants.id }).from(tenants)
      .where(and(inArray(tenants.id, ids), eq(tenants.isActive, true))) : [];
    if (!found.length) return fail("Pilih minimal satu organisasi.");
    audience = "tenants"; targets = found.map((t) => t.id);
  } else if (input.target !== "all") {
    if (!Object.hasOwn(ORG_TYPES, input.target)) return fail("Sasaran tidak dikenal.");
    audience = "types"; targets = [input.target];
  }
  await db.insert(notices).values({
    senderTenantId: sender.tenantId, senderName: sender.name, audience, targets,
    title, body, important: input.important === true, expiresOn,
  });
  return { success: true as const };
}

/** Pengumuman kiriman satu pengirim (bukan kabar otomatis), beserta jumlah akun yang membaca. */
const sentBy = (senderTenantId: string | null) => and(
  senderTenantId ? eq(notices.senderTenantId, senderTenantId) : isNull(notices.senderTenantId),
  isNull(notices.source),
);

export function listSent(senderTenantId: string | null) {
  return db.select({
    id: notices.id, title: notices.title, body: notices.body, audience: notices.audience, targets: notices.targets,
    important: notices.important, createdAt: notices.createdAt, reads: sql<number>`count(${noticeReads.userId})::int`,
  }).from(notices)
    .leftJoin(noticeReads, eq(noticeReads.noticeId, notices.id))
    .where(sentBy(senderTenantId))
    .groupBy(notices.id)
    .orderBy(desc(notices.createdAt))
    .limit(50);
}

export async function deleteSent(senderTenantId: string | null, id: string) {
  if (isUuid(id)) await db.delete(notices).where(and(eq(notices.id, id), sentBy(senderTenantId)));
}

/** Organisasi aktif untuk pilihan sasaran. */
export async function listTargetOrgs(exceptId?: string) {
  const rows = await db.select({ id: tenants.id, name: tenants.name }).from(tenants)
    .where(eq(tenants.isActive, true)).orderBy(tenants.name);
  return rows.filter((r) => r.id !== exceptId).map((r) => ({ value: r.id, label: r.name }));
}

/** Kabar otomatis ke IKPM Pusat; sumber yang sama diperbarui dan dianggap belum dibaca lagi. */
export async function notifyPusat(input: {
  source: string; senderTenantId: string; senderName: string; title: string; body: string; link: string; module: string;
}) {
  const values = { ...input, audience: "types" as const, targets: ["pusat"], createdAt: new Date() };
  const [row] = await db.insert(notices).values(values)
    .onConflictDoUpdate({ target: notices.source, set: values }).returning({ id: notices.id });
  if (row) await db.delete(noticeReads).where(eq(noticeReads.noticeId, row.id));
}
