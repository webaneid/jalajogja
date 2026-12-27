import "server-only";
// Tautan tanda tangan penerima tanpa login: token acak per surat + 6 digit terakhir nomor HP penerima.

import { createHash } from "crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import { RECIPIENT_MARK } from "./letter-consent";
import { signatureSourceId } from "./letter-content.server";

export const hashCode = (token: string, code: string) => createHash("sha256").update(`${token}:${code}`).digest("hex");
export const textHash = (s: string) => createHash("sha256").update(s).digest("hex");

export async function loadConsentLink(slug: string, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [org] = await db.select({ name: tenants.name, isActive: tenants.isActive }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!org?.isActive) return null;
  const tenant = createTenantDb(slug);
  const { schema } = tenant;
  const [row] = await tenant.db.select().from(schema.letterConsents).where(eq(schema.letterConsents.token, token)).limit(1);
  if (!row || (!row.answeredAt && row.tokenExpiresAt < new Date())) return null;
  const [letter] = await tenant.db.select().from(schema.letters).where(eq(schema.letters.id, row.letterId)).limit(1);
  if (!letter?.body?.includes(RECIPIENT_MARK)) return null;
  // Surat harus sudah ditandatangani pengurus (sendiri, atau lewat surat induk) sebelum bisa dijawab
  const sourceId = await signatureSourceId(tenant.db, schema, letter.id);
  const [signature] = await tenant.db.select({ id: schema.letterSignatures.id }).from(schema.letterSignatures)
    .where(and(eq(schema.letterSignatures.letterId, sourceId), isNotNull(schema.letterSignatures.signedAt))).limit(1);
  return { tenant, orgName: org.name, row, letter, sourceId, signed: !!signature };
}
