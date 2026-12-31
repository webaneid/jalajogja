import "server-only";
// Tanda tangan digital notulen: tautan per peran, hanya orangnya sendiri (login) yang bisa menandatangani.
import { createHash, randomUUID } from "node:crypto";
import { and, eq, isNull, isNotNull } from "drizzle-orm";
import { db, members, createTenantDb, type MinutesSignRole } from "@jalajogja/db";
import { getMinutes, type MinutesAccess } from "@/lib/minutes.server";
import { hasDashboardAccess } from "@/lib/dashboard-access.server";
import { ensureTerms } from "@/lib/term-sync.server";
import { currentOfficer } from "@/lib/officer-term.server";
import { isUuid } from "@/lib/activities";
import { buildVerifyUrl, generateQrDataUrl } from "@/lib/qr-code";
import { tenantQrColor } from "@/lib/qr-color.server";
import type { MinutesSignatures } from "@/lib/minutes-doc";

type Result<T = object> = ({ success: true } & T) | { success: false; error: string };
const fail = (error: string) => ({ success: false as const, error });
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;

export const isSignRole = (v: unknown): v is MinutesSignRole => v === "leader" || v === "notulis";

export async function getSignatures(slug: string, minutesId: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  return tdb.select().from(schema.minutesSignatures).where(eq(schema.minutesSignatures.minutesId, minutesId));
}

/** Akun yang berhak menandatangani peran ini; null = belum punya akun / bukan pengurus periode berjalan. */
export async function signerUserId(slug: string, row: { leaderOfficerId: string | null; notulisUserId: string | null }, role: MinutesSignRole) {
  const tenant = createTenantDb(slug);
  const { db: tdb, schema } = tenant;
  if (role === "notulis") {
    if (!row.notulisUserId) return null;
    const [u] = await tdb.select().from(schema.users).where(eq(schema.users.id, row.notulisUserId)).limit(1);
    // Akses yang sudah dicabut (ADR-0012) atau habis periodenya tidak bisa membaca/menandatangani
    return u && (await hasDashboardAccess(tenant, u)) ? u.betterAuthUserId : null;
  }
  if (!row.leaderOfficerId) return null;
  await ensureTerms(slug);
  const [officer] = await tdb.select({ memberId: schema.officers.memberId }).from(schema.officers)
    .where(and(eq(schema.officers.id, row.leaderOfficerId), currentOfficer(tenant))).limit(1);
  if (!officer) return null;
  const [m] = await db.select({ id: members.betterAuthUserId }).from(members).where(eq(members.id, officer.memberId)).limit(1);
  return m?.id ?? null;
}

/** Tautan tanda tangan untuk disalin; dibuat saat pertama diminta, diperbarui bila kedaluwarsa. */
export async function signLink(slug: string, access: MinutesAccess, minutesId: string, role: MinutesSignRole): Promise<Result<{ path: string }>> {
  if (!access.canWrite || !isSignRole(role)) return fail("Anda tidak berhak.");
  if (!(await getMinutes(slug, access, minutesId))) return fail("Notulen tidak ditemukan.");
  const { db: tdb, schema } = createTenantDb(slug);
  const t = schema.minutesSignatures;
  const where = and(eq(t.minutesId, minutesId), eq(t.role, role));
  await tdb.insert(t).values({ minutesId, role, token: randomUUID(), tokenExpiresAt: new Date(Date.now() + DAYS_30) }).onConflictDoNothing();
  let [sig] = await tdb.select().from(t).where(where).limit(1);
  if (!sig) return fail("Gagal membuat tautan.");
  if (!sig.signedAt && sig.tokenExpiresAt < new Date()) {
    [sig] = await tdb.update(t).set({ token: randomUUID(), tokenExpiresAt: new Date(Date.now() + DAYS_30) })
      .where(and(where, isNull(t.signedAt))).returning();
  }
  return { success: true, path: `/${slug}/ttd-notulen/${sig!.token}` };
}

/** Membuka kunci isi: semua tanda tangan dan tautan dihapus (QR lama menjadi tidak valid). */
export async function cancelSignatures(slug: string, access: MinutesAccess, minutesId: string): Promise<Result> {
  if (!access.canWrite) return fail("Anda tidak berhak.");
  if (!(await getMinutes(slug, access, minutesId))) return fail("Notulen tidak ditemukan.");
  const { db: tdb, schema } = createTenantDb(slug);
  await tdb.transaction(async (tx) => {
    await tx.select({ id: schema.meetingMinutes.id }).from(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, minutesId)).for("update");
    await tx.delete(schema.minutesSignatures).where(eq(schema.minutesSignatures.minutesId, minutesId));
    // Tautan bagikan ikut mati
    await tx.update(schema.meetingMinutes).set({ shareToken: null }).where(eq(schema.meetingMinutes.id, minutesId));
  });
  return { success: true };
}

const bothSigned = async (slug: string, minutesId: string) =>
  (await getSignatures(slug, minutesId)).filter((s) => s.signedAt).length === 2;

/** Tautan baca + unduh tanpa masuk; hanya setelah kedua tanda tangan lengkap. */
export async function shareLink(slug: string, access: MinutesAccess, minutesId: string): Promise<Result<{ path: string }>> {
  if (!access.canWrite) return fail("Anda tidak berhak.");
  if (!(await getMinutes(slug, access, minutesId))) return fail("Notulen tidak ditemukan.");
  const { db: tdb, schema } = createTenantDb(slug);
  const m = schema.meetingMinutes, t = schema.minutesSignatures;
  // Kunci yang sama dengan cancelSignatures: token tidak bisa terbit setelah tanda tangan dibatalkan
  const row = await tdb.transaction(async (tx) => {
    await tx.select({ id: m.id }).from(m).where(eq(m.id, minutesId)).for("update");
    const signed = await tx.select({ id: t.id }).from(t).where(and(eq(t.minutesId, minutesId), isNotNull(t.signedAt)));
    if (signed.length !== 2) return null;
    await tx.update(m).set({ shareToken: randomUUID() }).where(and(eq(m.id, minutesId), isNull(m.shareToken)));
    const [r] = await tx.select({ token: m.shareToken }).from(m).where(eq(m.id, minutesId)).limit(1);
    return r;
  });
  if (row === null) return fail("Tautan tersedia setelah kedua tanda tangan lengkap.");
  return row?.token ? { success: true, path: `/${slug}/notulen/${row.token}` } : fail("Gagal membuat tautan.");
}

/** Notulen di balik tautan bagikan; null = tidak berlaku. */
export async function sharedMinutes(slug: string, token: string) {
  if (!isUuid(token)) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select().from(schema.meetingMinutes).where(eq(schema.meetingMinutes.shareToken, token)).limit(1);
  return row && (await bothSigned(slug, row.id)) ? row : null;
}

/** Data untuk halaman tautan; null = tautan tidak berlaku. */
export async function signContext(slug: string, token: string) {
  if (!isUuid(token)) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const [sig] = await tdb.select().from(schema.minutesSignatures).where(eq(schema.minutesSignatures.token, token)).limit(1);
  if (!sig || (!sig.signedAt && sig.tokenExpiresAt < new Date())) return null;
  const [row] = await tdb.select().from(schema.meetingMinutes).where(eq(schema.meetingMinutes.id, sig.minutesId)).limit(1);
  return row ? { sig, row } : null;
}

export async function signMinutes(slug: string, token: string, userId: string, version: string): Promise<Result> {
  const ctx = await signContext(slug, token);
  if (!ctx) return fail("Tautan tanda tangan tidak berlaku.");
  const { sig, row } = ctx;
  if (sig.signedAt) return fail("Sudah ditandatangani.");
  if ((await signerUserId(slug, row, sig.role)) !== userId) return fail("Anda tidak berhak menandatangani notulen ini.");

  const { db: tdb, schema } = createTenantDb(slug);
  const now = new Date();
  const hash = createHash("sha256").update(`${sig.id}:${row.id}:${now.toISOString()}:${randomUUID()}`).digest("hex");
  return tdb.transaction(async (tx) => {
    // Kunci notulen: isi tidak bisa berubah di antara pemeriksaan dan tanda tangan
    const m = schema.meetingMinutes;
    const [locked] = await tx.select({ updatedAt: m.updatedAt }).from(m).where(eq(m.id, row.id)).for("update");
    if (!locked || locked.updatedAt.toISOString() !== version) return fail("Isi notulen berubah. Muat ulang dan baca kembali.");
    const t = schema.minutesSignatures;
    const done = await tx.update(t).set({ signedAt: now, verificationHash: hash })
      .where(and(eq(t.id, sig.id), eq(t.token, token), isNull(t.signedAt))).returning({ id: t.id });
    return done.length ? { success: true as const } : fail("Tautan sudah tidak berlaku. Muat ulang halaman.");
  });
}

/** QR untuk peran yang sudah menandatangani (pratinjau dan PDF). */
export async function signedQr(slug: string, minutesId: string): Promise<MinutesSignatures> {
  const out: MinutesSignatures = {};
  const color = await tenantQrColor(slug);
  for (const s of await getSignatures(slug, minutesId)) {
    if (!s.signedAt || !s.verificationHash) continue;
    const verifyUrl = buildVerifyUrl(slug, s.verificationHash);
    out[s.role] = { verifyUrl, qrDataUrl: await generateQrDataUrl(verifyUrl, color), signedAt: s.signedAt };
  }
  return out;
}

/** Untuk halaman verifikasi publik. */
export async function findMinutesSignature(slug: string, hash: string) {
  const { db: tdb, schema } = createTenantDb(slug);
  const s = schema.minutesSignatures, m = schema.meetingMinutes;
  const [row] = await tdb.select({
    role: s.role, signedAt: s.signedAt, title: m.title, meetingDate: m.meetingDate,
    leaderName: m.leaderName, leaderPosition: m.leaderPosition, notulisName: m.notulisName,
  }).from(s).innerJoin(m, eq(m.id, s.minutesId))
    .where(and(eq(s.verificationHash, hash), isNotNull(s.signedAt))).limit(1)
    .catch(() => []);   // migration 0133 belum jalan = tidak ditemukan
  return row ?? null;
}
