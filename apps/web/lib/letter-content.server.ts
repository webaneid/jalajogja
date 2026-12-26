import "server-only";
// Isi surat: sidik isi, data penerima, dan kunci surat yang sudah ditandatangani.
// Dipakai halaman tanda tangan, detail, PDF, dan Server Action supaya aturannya satu.

import { createHash } from "crypto";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import { decryptPii, type createTenantDb } from "@jalajogja/db";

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
  };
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
    return { locked: false as const, value: await fn(tx, ids) };
  });
}

/** Kunci objek PDF di bucket privat: satu berkas per surat. */
export const letterPdfKey = (letterId: string) => `letters/pdf/${letterId}.pdf`;
