import "server-only";
// Tautan form kesediaan tanpa login: token acak per salinan + kode OTP ke WA/email yang tersimpan di data penerima.

import { createHash } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { contacts, createTenantDb, db, members, tenantMemberships, tenants } from "@jalajogja/db";
import { isUuid } from "./address-book";
import { signatureSourceId } from "./letter-content.server";

type Tenant = ReturnType<typeof createTenantDb>;

export const textHash = (s: { title: string; statement: string; closing: string }) =>
  createHash("sha256").update(JSON.stringify([s.title, s.statement, s.closing])).digest("hex");

export const hashCode = (token: string, code: string) => createHash("sha256").update(`${token}:${code}`).digest("hex");

/** Anggota milik tenant ini saja (public.members lintas tenant). */
export async function tenantMemberNames(slug: string, ids: string[]): Promise<Map<string, string>> {
  const valid = ids.filter(isUuid);
  if (!valid.length) return new Map();
  const rows = await db.select({ id: members.id, name: members.name }).from(members)
    .innerJoin(tenantMemberships, eq(tenantMemberships.memberId, members.id))
    .innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
    .where(and(eq(tenants.slug, slug), inArray(members.id, valid)));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** Kontak dan isian awal penerima, dibaca dari data (bukan dari yang dikirim browser saat salinan dibuat). */
export async function consentRecipient(slug: string, { db: tdb, schema }: Tenant, mergeFields: unknown, name: string) {
  const mf = (mergeFields ?? {}) as Record<string, string>;
  const [type, id] = (mf["recipient.ref"] ?? "").split(":");
  const prefill = { name, alumni: "", phone: "", address: mf["recipient.address"] ?? "" };
  let email = "";
  if (type === "member" && id && (await tenantMemberNames(slug, [id])).has(id)) {
    const [m] = await db.select({ year: members.graduationYear, phone: contacts.phone, wa: contacts.whatsapp, email: contacts.email })
      .from(members).leftJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, id)).limit(1);
    prefill.alumni = m?.year ? String(m.year) : "";
    prefill.phone = m?.wa || m?.phone || "";
    email = m?.email ?? "";
  } else if (type === "contact" && isUuid(id)) {
    const [c] = await tdb.select({ phone: schema.letterContacts.phone, email: schema.letterContacts.email })
      .from(schema.letterContacts).where(eq(schema.letterContacts.id, id)).limit(1);
    prefill.phone = c?.phone ?? "";
    email = c?.email ?? "";
  }
  return { prefill, phone: prefill.phone, email };
}

export async function loadConsentLink(slug: string, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [org] = await db.select({ name: tenants.name, isActive: tenants.isActive }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!org?.isActive) return null;
  const tenant = createTenantDb(slug);
  const { schema } = tenant;
  const [row] = await tenant.db.select().from(schema.letterConsents).where(eq(schema.letterConsents.token, token)).limit(1);
  if (!row || (!row.answeredAt && row.tokenExpiresAt < new Date())) return null;
  const [letter] = await tenant.db.select().from(schema.letters).where(eq(schema.letters.id, row.letterId)).limit(1);
  if (!letter?.bulkParentId) return null;
  const [form] = await tenant.db.select().from(schema.letterConsentForms)
    .where(eq(schema.letterConsentForms.letterId, letter.bulkParentId)).limit(1);
  if (!form) return null;
  // Surat harus sudah ditandatangani pengurus sebelum bisa dijawab
  const signed = (await signatureSourceId(tenant.db, schema, letter.id)) !== letter.id;
  return { tenant, orgName: org.name, row, letter, form, signed };
}
