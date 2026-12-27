import "server-only";
// Isi surat: sidik isi, data penerima, dan kunci surat yang sudah ditandatangani.
// Dipakai halaman tanda tangan, detail, PDF, dan Server Action supaya aturannya satu.

import { createHash } from "crypto";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import { db, decryptPii, members, type createTenantDb } from "@jalajogja/db";
import { VAR_PREFIX, variableValues } from "./letter-variables";

type Tenant = ReturnType<typeof createTenantDb>;
type Tx = Parameters<Parameters<Tenant["db"]["transaction"]>[0]>[0];

export const SIGNED_LOCK_MESSAGE =
  "Surat sudah ditandatangani, isinya terkunci. Buat surat baru untuk koreksi.";

/** Sidik bagian surat yang dibaca penandatangan. */
export function letterContentHash(l: {
  subject: string; body: string | null; letterNumber: string | null; letterDate: string;
  sender: string; recipient: string; attachmentLabel: string | null; mergeFields: unknown;
  typeId: string | null; signatureLayout: string; paperSize: string;
}): string {
  const mf = (l.mergeFields ?? {}) as Record<string, unknown>;
  return createHash("sha256").update(JSON.stringify([
    l.subject, l.body, l.letterNumber, l.letterDate, l.sender, l.recipient, l.attachmentLabel,
    l.typeId, l.signatureLayout, l.paperSize,
    Object.keys(mf).sort().map((k) => [k, mf[k]]),
  ])).digest("hex");
}

/** Form surat menyimpan `recipient_x`, surat massal `recipient.x` — baca keduanya. */
export function recipientDataFromMergeFields(mergeFields: unknown) {
  const mf = (mergeFields ?? {}) as Record<string, string>;
  const get = (k: string) => mf[`recipient_${k}`] ?? mf[`recipient.${k}`] ?? "";
  const nik = get("nik");
  return {
    title: get("title"), organization: get("organization"), address: get("address"),
    phone: get("phone"), email: get("email"), number: get("number"),
    nik: decryptPii(nik) ?? nik,   // data lama masih polos
    vars: variableValues(mergeFields),
  };
}

/**
 * Nilai {{signer.*}}: pengurus yang DIPASANG di slot, walau belum tanda tangan (supaya surat bisa diperiksa
 * sebelum ditandatangani). QR dan blok tanda tangan tetap hanya untuk yang sudah tanda tangan.
 */
export async function assignedSigners({ db: tdb, schema }: Tenant, sourceId: string) {
  const rows = await tdb
    .select({ memberId: schema.officers.memberId, position: schema.officers.position, division: schema.divisions.name })
    .from(schema.letterSignatures)
    .innerJoin(schema.officers, eq(schema.officers.id, schema.letterSignatures.officerId))
    .leftJoin(schema.divisions, eq(schema.divisions.id, schema.officers.divisionId))
    .where(eq(schema.letterSignatures.letterId, sourceId))
    .orderBy(schema.letterSignatures.slotSection, schema.letterSignatures.slotOrder);
  const ids = rows.map((r) => r.memberId);
  const names = new Map((ids.length
    ? await db.select({ id: members.id, name: members.name }).from(members).where(inArray(members.id, ids))
    : []).map((m) => [m.id, m.name]));
  return rows.map((r) => ({ name: names.get(r.memberId) ?? "—", position: r.position, division: r.division ?? "" }));
}

type Shared = {
  subject: string; body: string | null; typeId: string | null; letterDate: string; sender: string;
  attachmentLabel: string | null; mergeFields: unknown;
};

/** Bagian yang HARUS sama persis antara induk dan salinan agar tanda tangan induk berlaku. */
const sharedContent = (l: Shared) => JSON.stringify([
  l.subject, l.body, l.typeId, l.letterDate, l.sender, l.attachmentLabel ?? "",
  Object.entries((l.mergeFields ?? {}) as Record<string, unknown>).filter(([k]) => k.startsWith(VAR_PREFIX)).sort(),
]);

/**
 * Surat yang tanda tangannya dipakai `letterId`. Salinan per penerima memakai tanda tangan induk selama ia
 * tidak punya tanda tangan sendiri dan isinya masih sama; selain itu miliknya sendiri.
 */
export async function signatureSourceId(exec: Tenant["db"] | Tx, schema: Tenant["schema"], letterId: string): Promise<string> {
  const [copy] = await exec.select().from(schema.letters).where(eq(schema.letters.id, letterId)).limit(1);
  if (!copy?.bulkParentId) return letterId;
  const [parent] = await exec.select().from(schema.letters).where(eq(schema.letters.id, copy.bulkParentId)).limit(1);
  if (!parent || sharedContent(parent) !== sharedContent(copy)) return letterId;
  const signed = await exec.select({ letterId: schema.letterSignatures.letterId }).from(schema.letterSignatures)
    .where(and(inArray(schema.letterSignatures.letterId, [copy.id, parent.id]), isNotNull(schema.letterSignatures.signedAt)));
  if (signed.some((s) => s.letterId === copy.id)) return letterId;
  return signed.some((s) => s.letterId === parent.id) ? parent.id : letterId;
}

/**
 * Jalankan `fn` hanya bila surat belum ditandatangani. Baris surat dikunci dulu, sehingga
 * tidak bisa berselang-seling dengan `signByTokenAction` (yang mengunci baris yang sama).
 * `withCopies`: untuk hapus — salinan surat massal ikut terhapus (cascade), jadi ikut diperiksa.
 */
export async function withUnsignedLetter<T>(
  { db, schema }: Tenant, letterId: string, fn: (tx: Tx, ids: string[]) => Promise<T>, withCopies = false,
): Promise<{ locked: true } | { locked: false; value: T }> {
  return db.transaction(async (tx) => {
    const rows = await tx.select({ id: schema.letters.id }).from(schema.letters)
      .where(withCopies
        ? or(eq(schema.letters.id, letterId), eq(schema.letters.bulkParentId, letterId))
        : eq(schema.letters.id, letterId))
      .for("update");
    const ids = rows.map((r) => r.id);
    if (!ids.length) ids.push(letterId);
    const [signed] = await tx.select({ id: schema.letterSignatures.id }).from(schema.letterSignatures)
      .where(and(inArray(schema.letterSignatures.letterId, ids), isNotNull(schema.letterSignatures.signedAt)))
      .limit(1);
    if (signed) return { locked: true as const };
    // Jawaban kesediaan = tanda tangan penerima: suratnya tidak boleh berubah atau hilang
    const [answered] = await tx.select({ id: schema.letterConsents.id }).from(schema.letterConsents)
      .where(and(inArray(schema.letterConsents.letterId, ids), isNotNull(schema.letterConsents.answeredAt)))
      .limit(1);
    if (answered) return { locked: true as const };
    // Salinan yang memakai tanda tangan induk ikut terkunci (menghapusnya tetap boleh)
    if (!withCopies && (await signatureSourceId(tx, schema, letterId)) !== letterId) return { locked: true as const };
    return { locked: false as const, value: await fn(tx, ids) };
  });
}

/** Kunci objek PDF di bucket privat: satu berkas per surat. */
export const letterPdfKey = (letterId: string) => `letters/pdf/${letterId}.pdf`;
