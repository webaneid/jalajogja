import "server-only";
// Siapa boleh melihat surat mana, riwayat perubahan, dan penomoran. docs/audit-surat-2026-12.md S6, F2, S12.

import { and, eq, ne, or, sql, type SQL } from "drizzle-orm";
import { createTenantDb, db, members } from "@jalajogja/db";
import { getSuratScope } from "@/lib/permissions";
import type { TenantAccessResult as TenantAccess } from "@/lib/tenant";
import { letterPdfKey } from "@/lib/letter-content.server";
import { deletePrivate, deleteLegacyLetterPdf } from "@/lib/minio";

type Tenant = ReturnType<typeof createTenantDb>;

/**
 * Syarat WHERE atas tabel letters. `undefined` = lihat semua (admin, ketua, sekretaris, peran "Lihat" ke atas).
 * Peran "Sendiri" (mis. bendahara, divisi): buatannya, yang perlu ia tanda tangani, atau yang dikirim kepadanya.
 */
export function visibleLetters({ schema }: Tenant, access: TenantAccess): SQL | undefined {
  const scope = getSuratScope(access.tenantUser);
  if (scope === "all") return undefined;
  if (scope === "none") return sql`false`;
  const { letters, letterSignatures: ls, officers, letterDispositions: ld } = schema;
  const memberId = access.tenantUser.memberId ?? null;
  return or(
    eq(letters.createdBy, access.tenantUser.id),
    memberId ? sql`EXISTS (SELECT 1 FROM ${ls} JOIN ${officers} ON ${officers.id} = ${ls.officerId}
      WHERE ${ls.letterId} = ${letters.id} AND ${officers.memberId} = ${memberId})` : undefined,
    memberId ? sql`EXISTS (SELECT 1 FROM ${ld} WHERE ${ld.letterId} = ${letters.id} AND ${ld.memberId} = ${memberId})` : undefined,
  );
}

export async function canSeeLetter(tenant: Tenant, access: TenantAccess, letterId: string): Promise<boolean> {
  const { letters } = tenant.schema;
  const scope = visibleLetters(tenant, access);
  const [row] = await tenant.db.select({ id: letters.id }).from(letters)
    .where(scope ? sql`${letters.id} = ${letterId} AND (${scope})` : eq(letters.id, letterId)).limit(1);
  return !!row;
}

export async function actorName(access: TenantAccess): Promise<string> {
  const id = access.tenantUser.memberId;
  if (!id) return "Pengurus";
  const [m] = await db.select({ name: members.name }).from(members).where(eq(members.id, id)).limit(1);
  return m?.name ?? "Pengurus";
}

/** Riwayat tidak boleh menggagalkan aksinya sendiri. */
export async function logLetter({ db: tdb, schema }: Tenant, letterId: string, actor: string, action: string, detail?: string | null) {
  await tdb.insert(schema.letterEvents).values({ letterId, actorName: actor, action, detail: detail?.slice(0, 500) ?? null })
    .catch((e) => console.error("[logLetter]", e));
}

/** Nomor urut berikutnya — satu pernyataan, aman saat bersamaan. */
export async function nextSequence(
  { db: tdb, schema }: Tenant, year: number, type: "outgoing" | "incoming" | "internal", category: string,
): Promise<number> {
  const t = schema.letterNumberSequences;
  const [row] = await tdb.insert(t).values({ year, type, category, lastNumber: 1 })
    .onConflictDoUpdate({ target: [t.year, t.type, t.category], set: { lastNumber: sql`${t.lastNumber} + 1`, updatedAt: new Date() } })
    .returning({ n: t.lastNumber });
  return row!.n;
}

/** Nomor berikutnya yang belum dipakai surat keluar/nota mana pun (nomor bisa pernah diketik manual). */
export async function nextUnusedNumber(
  tenant: Tenant, year: number, type: "outgoing" | "incoming" | "internal", category: string, format: (n: number) => string,
): Promise<string> {
  const { letters } = tenant.schema;
  for (let attempt = 0; attempt < 500; attempt++) {
    const number = format(await nextSequence(tenant, year, type, category));
    const [used] = await tenant.db.select({ id: letters.id }).from(letters)
      .where(and(eq(letters.letterNumber, number), ne(letters.type, "incoming"))).limit(1);
    if (!used) return number;
  }
  throw new Error("Tidak menemukan nomor surat yang kosong.");
}

/** PDF tersimpan dibuang begitu isi atau tanda tangan berubah, supaya tidak pernah basi. */
export async function dropLetterPdf({ db: tdb, schema }: Tenant, slug: string, letterId: string) {
  const [row] = await tdb.select({ url: schema.letters.pdfUrl }).from(schema.letters).where(eq(schema.letters.id, letterId));
  if (!row?.url) return;
  await tdb.update(schema.letters).set({ pdfUrl: null, pdfGeneratedAt: null }).where(eq(schema.letters.id, letterId));
  await Promise.all([deletePrivate(slug, letterPdfKey(letterId)), deleteLegacyLetterPdf(slug, row.url)])
    .catch((e) => console.error("[dropLetterPdf]", e));
}
