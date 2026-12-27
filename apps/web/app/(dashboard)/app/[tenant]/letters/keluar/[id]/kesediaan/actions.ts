"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { actorName, dropLetterPdf, logLetter } from "@/lib/letter-access.server";
import { consentRecipient } from "@/lib/letter-consent.server";
import { sendWaNotification } from "@/lib/whatsapp";
import { checkRateLimit } from "@/lib/rate-limit";
import { signatureSourceId } from "@/lib/letter-content.server";

type Result = { success: true } | { success: false; error: string };
const LINK_DAYS = 60;

/** Induk surat massal milik tenant ini, hanya untuk yang boleh mengubah surat. */
async function parentOf(slug: string, parentId: string) {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "surat")) return null;
  const tenant = createTenantDb(slug);
  const [parent] = await tenant.db.select({ id: tenant.schema.letters.id }).from(tenant.schema.letters)
    .where(and(eq(tenant.schema.letters.id, parentId), eq(tenant.schema.letters.isBulk, true), isNull(tenant.schema.letters.bulkParentId))).limit(1);
  return parent ? tenant : null;
}

export async function saveConsentFormAction(
  slug: string, parentId: string, input: { title: string; statement: string; closing: string },
): Promise<Result> {
  const tenant = await parentOf(slug, parentId);
  if (!tenant) return { success: false, error: "Akses ditolak." };
  const { db, schema } = tenant;
  const value = {
    title: String(input?.title ?? "").trim().slice(0, 200),
    statement: String(input?.statement ?? "").trim().slice(0, 3000),
    closing: String(input?.closing ?? "").trim().slice(0, 1000),
  };
  if (!value.title || !value.statement) return { success: false, error: "Judul dan pernyataan wajib diisi." };
  await db.insert(schema.letterConsentForms).values({ letterId: parentId, ...value })
    .onConflictDoUpdate({ target: schema.letterConsentForms.letterId, set: { ...value, updatedAt: new Date() } });
  // PDF salinan memuat lembar form ini
  const copies = await db.select({ id: schema.letters.id }).from(schema.letters).where(eq(schema.letters.bulkParentId, parentId));
  for (const c of copies) await dropLetterPdf(tenant, slug, c.id);
  revalidatePath(`/app/${slug}/letters/keluar/${parentId}/kesediaan`);
  return { success: true };
}

/** Buat (atau perpanjang) tautan untuk semua salinan yang belum menjawab. */
export async function createConsentLinksAction(slug: string, parentId: string): Promise<Result> {
  const tenant = await parentOf(slug, parentId);
  if (!tenant) return { success: false, error: "Akses ditolak." };
  const { db, schema } = tenant;
  const [form] = await db.select({ id: schema.letterConsentForms.letterId }).from(schema.letterConsentForms)
    .where(eq(schema.letterConsentForms.letterId, parentId)).limit(1);
  if (!form) return { success: false, error: "Simpan form kesediaan dulu." };
  const copies = await db.select({ id: schema.letters.id }).from(schema.letters).where(eq(schema.letters.bulkParentId, parentId));
  if (!copies.length) return { success: false, error: "Belum ada penerima." };
  if ((await signatureSourceId(db, schema, copies[0]!.id)) === copies[0]!.id) {
    return { success: false, error: "Tandatangani surat induk dulu, baru bagikan tautannya." };
  }
  const until = new Date(Date.now() + LINK_DAYS * 86_400_000);
  const t = schema.letterConsents;
  await db.insert(t).values(copies.map((c) => ({ letterId: c.id, token: randomBytes(32).toString("hex"), tokenExpiresAt: until })))
    .onConflictDoNothing({ target: t.letterId });
  await db.update(t).set({ tokenExpiresAt: until }).where(and(inArray(t.letterId, copies.map((c) => c.id)), isNull(t.answeredAt)));
  revalidatePath(`/app/${slug}/letters/keluar/${parentId}/kesediaan`);
  return { success: true };
}

/** Tautan bocor atau salah kirim: token lama dimatikan (hanya yang belum menjawab). */
export async function resetConsentLinkAction(slug: string, parentId: string, copyId: string): Promise<Result> {
  const tenant = await parentOf(slug, parentId);
  if (!tenant) return { success: false, error: "Akses ditolak." };
  const { db, schema } = tenant;
  const [copy] = await db.select({ id: schema.letters.id }).from(schema.letters)
    .where(and(eq(schema.letters.id, copyId), eq(schema.letters.bulkParentId, parentId))).limit(1);
  if (!copy) return { success: false, error: "Salinan tidak ditemukan." };
  const t = schema.letterConsents;
  await db.update(t).set({ token: randomBytes(32).toString("hex"), codeHash: null, codeAttempts: 0 })
    .where(and(eq(t.letterId, copyId), isNull(t.answeredAt)));
  revalidatePath(`/app/${slug}/letters/keluar/${parentId}/kesediaan`);
  return { success: true };
}

/** Kirim tautan ke SATU penerima lewat WA organisasi. Sengaja tidak ada kirim massal (risiko nomor diblokir). */
export async function sendConsentWaAction(slug: string, parentId: string, copyId: string): Promise<Result> {
  const tenant = await parentOf(slug, parentId);
  if (!tenant) return { success: false, error: "Akses ditolak." };
  const { db, schema } = tenant;
  const [copy] = await db.select().from(schema.letters)
    .where(and(eq(schema.letters.id, copyId), eq(schema.letters.bulkParentId, parentId))).limit(1);
  const [consent] = copy
    ? await db.select().from(schema.letterConsents).where(eq(schema.letterConsents.letterId, copyId)).limit(1)
    : [];
  if (!copy || !consent || consent.answeredAt) return { success: false, error: "Tidak ada tautan yang perlu dikirim." };
  if (!checkRateLimit(`kesediaan-wa:${slug}`, 10, 10 * 60_000).allowed) {
    return { success: false, error: "Sudah 10 pesan dalam 10 menit. Beri jeda supaya nomor WA tidak diblokir." };
  }
  const { phone } = await consentRecipient(slug, tenant, copy.mergeFields, copy.recipient);
  if (!phone) return { success: false, error: "Penerima ini belum punya nomor HP." };

  const general = await getSettings(tenant, "general");
  const org = (general["site_name"] as string | undefined) ?? "Pengurus";
  const url = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:6202"}/${slug}/kesediaan/${consent.token}`;
  const message = `Assalamualaikum ${copy.recipient},\n\n${org} mengirim surat "${copy.subject}". Mohon dibaca dan diisi form kesediaannya di tautan pribadi berikut:\n${url}`;
  const sent = await sendWaNotification({ slug, event: "otp_login", to: phone, message, skipEventToggle: true });
  if (!sent.ok) return { success: false, error: "WA organisasi gagal mengirim. Periksa sambungannya di Pengaturan, atau pakai WA Anda." };
  await logLetter(tenant, copyId, await actorName((await getTenantAccess(slug))!), "Tautan kesediaan dikirim lewat WA", copy.recipient);
  return { success: true };
}
