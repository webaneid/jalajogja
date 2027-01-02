import "server-only";
// Tautan baca surat tanpa login: token acak + 4 digit terakhir HP penerima (bila punya), 5x salah terkunci.

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { and, eq, sql } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import { canReceiveLetter, memberContact } from "@/lib/letter-notify.server";
import { lastFourDigits } from "@/lib/pj-notification.server";

export const LINK_MAX_ATTEMPTS = 5;

export async function loadLetterLink(slug: string, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [org] = await db.select({ id: tenants.id, tenantType: tenants.tenantType, name: tenants.name, isActive: tenants.isActive }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!org?.isActive) return null;
  const tenant = createTenantDb(slug);
  const t = tenant.schema.letterDispositions;
  const [row] = await tenant.db.select().from(t).where(eq(t.token, token)).limit(1);
  if (!row) return loadShareLink(tenant, org.name, token);
  if (row.tokenExpiresAt < new Date()) return null;
  // Penerima yang sudah dikeluarkan tidak bisa membaca lagi
  if (!(await canReceiveLetter(slug, org, row.memberId))) return null;
  const contact = await memberContact(row.memberId);
  if (!contact) return null;
  const pin = contact.phone ? lastFourDigits(contact.phone) : "";
  return { tenant, orgName: org.name, row: row as LinkRow, recipientName: contact.name, pin: pin.length === 4 ? pin : "" };
}

type Tenant = ReturnType<typeof createTenantDb>;
type LinkRow = {
  id: string; letterId: string; token: string; kind: "tindak_lanjut" | "pemberitahuan" | "bagikan";
  instruction: string | null; dueDate: string | null; doneAt: Date | null; doneNote: string | null;
};

/** Tautan "Bagikan": tidak terikat orang, jadi tanpa verifikasi HP; hanya surat masuk yang sudah diterima. */
async function loadShareLink(tenant: Tenant, orgName: string, token: string) {
  const t = tenant.schema.letters;
  const [letter] = await tenant.db.select({ id: t.id, mergeFields: t.mergeFields, status: t.interTenantStatus }).from(t)
    .where(and(eq(t.type, "incoming"), sql`${t.mergeFields}->>'share.token' = ${token}`)).limit(1);
  const expires = (letter?.mergeFields as Record<string, string> | null)?.["share.expires"];
  if (!letter || letter.status === "pending" || !expires || expires < new Date().toISOString()) return null;
  const row: LinkRow = {
    id: letter.id, letterId: letter.id, token, kind: "bagikan",
    instruction: null, dueDate: null, doneAt: null, doneNote: null,
  };
  return { tenant, orgName, row, recipientName: "", pin: "" };
}

export type LetterLink = NonNullable<Awaited<ReturnType<typeof loadLetterLink>>>;

const secret = () => {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET belum diisi.");
  return s;
};
const sign = (row: { id: string; token: string }) => createHmac("sha256", secret()).update(`surat:${row.id}:${row.token}`).digest("hex");
const cookieName = (id: string) => `surat_${id}`;

export async function setLetterCookie(row: { id: string; token: string }) {
  (await cookies()).set(cookieName(row.id), sign(row), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 2 * 60 * 60,
  });
}

export async function isUnlocked(link: LetterLink): Promise<boolean> {
  if (!link.pin) return true;
  const got = Buffer.from((await cookies()).get(cookieName(link.row.id))?.value ?? "");
  const want = Buffer.from(sign(link.row));
  return got.length === want.length && timingSafeEqual(got, want);
}
