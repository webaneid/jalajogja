"use server";

// Kirim ke organisasi, terima, dan tautan bagikan. docs/rencana-surat-kirim-antar-organisasi.md
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { actorName, logLetter } from "@/lib/letter-access.server";
import { deliverLetter, listRecipientOrgs, receiveLetter } from "@/lib/letter-send.server";
import { waAppUrl } from "@/lib/wa-notify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHARE_MS = 30 * 24 * 60 * 60 * 1000;
const DENIED = { success: false as const, error: "Akses ditolak." };

async function gate(slug: string, letterId: string) {
  const access = await getTenantAccess(slug);
  return access && UUID.test(letterId) && canEdit(access.tenantUser, "surat") ? access : null;
}

/** Nama organisasi untuk kolom Kepada/Pengirim. */
export async function listRecipientOrgsAction(slug: string) {
  const access = await getTenantAccess(slug);
  return access && canEdit(access.tenantUser, "surat") ? listRecipientOrgs(slug) : [];
}

export async function sendLetterAction(slug: string, letterId: string, tenantIds: string[]) {
  const access = await gate(slug, letterId);
  if (!access || !Array.isArray(tenantIds)) return DENIED;
  if (!checkRateLimit(`surat-kirim:${slug}`, 30, 60 * 60_000).allowed) return { success: false as const, error: "Terlalu sering. Coba lagi nanti." };
  const res = await deliverLetter(access, slug, letterId, tenantIds);
  revalidatePath(`/app/${slug}/letters`, "layout");
  return res;
}

export async function receiveLetterAction(slug: string, letterId: string) {
  const access = await gate(slug, letterId);
  if (!access) return DENIED;
  const res = await receiveLetter(access, slug, letterId);
  revalidatePath(`/app/${slug}`, "layout");
  return res;
}

/** Tautan baca untuk siapa pun pemegangnya; hanya surat masuk yang sudah diterima. */
export async function shareLetterAction(slug: string, letterId: string) {
  const access = await gate(slug, letterId);
  if (!access) return DENIED;
  const tenant = createTenantDb(slug);
  const t = tenant.schema.letters;
  const token = randomBytes(32).toString("hex");
  const share = JSON.stringify({ "share.token": token, "share.expires": new Date(Date.now() + SHARE_MS).toISOString() });
  const [row] = await tenant.db.update(t)
    .set({ mergeFields: sql`coalesce(${t.mergeFields}, '{}'::jsonb) || ${share}::jsonb` })
    .where(and(eq(t.id, letterId), eq(t.type, "incoming"), or(isNull(t.interTenantStatus), ne(t.interTenantStatus, "pending"))))
    .returning({ id: t.id });
  if (!row) return { success: false as const, error: "Surat harus diterima dulu." };
  await logLetter(tenant, letterId, await actorName(access), "Tautan bagikan dibuat");
  revalidatePath(`/app/${slug}/letters/masuk/${letterId}`);
  return { success: true as const, url: await waAppUrl(slug, `/surat/${token}`) };
}

export async function unshareLetterAction(slug: string, letterId: string) {
  const access = await gate(slug, letterId);
  if (!access) return DENIED;
  const tenant = createTenantDb(slug);
  const t = tenant.schema.letters;
  await tenant.db.update(t).set({ mergeFields: sql`${t.mergeFields} - 'share.token' - 'share.expires'` }).where(eq(t.id, letterId));
  await logLetter(tenant, letterId, await actorName(access), "Tautan bagikan dicabut");
  revalidatePath(`/app/${slug}/letters/masuk/${letterId}`);
  return { success: true as const };
}
