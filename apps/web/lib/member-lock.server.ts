import "server-only";

// Kunci edit data anggota (docs/arsitektur-anggota-upgrade.md § 9).
// PEMANGGIL wajib sudah memastikan userId berhak mengedit memberId.

import { and, eq, sql } from "drizzle-orm";
import { db, memberEditLocks as locks } from "@jalajogja/db";
import { auth } from "@/lib/auth";

export const LOCK_LOST_MESSAGE =
  "Data ini sedang atau sudah diubah pihak lain. Muat ulang halaman sebelum menyimpan.";

const TTL = sql`now() + interval '2 minutes'`;

export type AcquireResult =
  | { ok: true; version: number }
  | { ok: false; reason: "locked"; holderName: string; holderTenantId: string | null }
  | { ok: false; reason: "stale" | "taken" };

/**
 * Ambil / perpanjang kunci. Gagal bila dipegang orang lain, atau bila data sudah disimpan
 * form lain sejak `baseVersion` dimuat. Orang yang sama boleh mengambil alih kuncinya sendiri.
 */
export async function acquireEditLock(p: {
  memberId: string; token: string; userId: string; holderName: string;
  holderTenantId: string | null; baseVersion: number;
  beat?: boolean;   // detak: hanya memperpanjang kunci milik form ini, tidak mengambil alih
}): Promise<AcquireResult> {
  if (p.beat) {
    const [kept] = await db.update(locks).set({ expiresAt: TTL })
      .where(and(eq(locks.memberId, p.memberId), eq(locks.token, p.token), eq(locks.userId, p.userId)))
      .returning({ version: locks.version });
    if (kept) return { ok: true, version: kept.version };
  }
  const holder = { token: p.token, userId: p.userId, holderName: p.holderName, holderTenantId: p.holderTenantId, expiresAt: TTL };
  const [row] = p.beat ? [] : await db
    .insert(locks)
    .values({ memberId: p.memberId, ...holder })
    .onConflictDoUpdate({
      target: locks.memberId,
      set: holder,
      setWhere: sql`(${locks.expiresAt} < now() OR ${locks.userId} = ${p.userId})
        AND (${locks.version} = ${p.baseVersion} OR ${locks.savedToken} = ${p.token})`,
    })
    .returning({ version: locks.version });
  if (row) return { ok: true, version: row.version };

  const [cur] = await db
    .select({ userId: locks.userId, holderName: locks.holderName, holderTenantId: locks.holderTenantId, active: sql<boolean>`${locks.expiresAt} >= now()` })
    .from(locks)
    .where(eq(locks.memberId, p.memberId));
  if (cur?.active && cur.userId !== p.userId)
    return { ok: false, reason: "locked", holderName: cur.holderName, holderTenantId: cur.holderTenantId };
  return { ok: false, reason: p.beat ? "taken" : "stale" };
}

/** Lepas kunci. Token tetap tersimpan: simpan yang menyusul masih sah selama belum diambil orang lain. */
export async function releaseEditLock(memberId: string, token: string, userId: string): Promise<void> {
  await db.update(locks)
    .set({ expiresAt: sql`now() - interval '1 second'` })
    .where(and(eq(locks.memberId, memberId), eq(locks.token, token), eq(locks.userId, userId)));
}

/**
 * Wajib sebelum setiap penyimpanan: kunci masih milik form ini → versi dinaikkan (satu UPDATE).
 * Tidak memeriksa kedaluwarsa: selama token belum diganti, tidak ada form lain yang menyentuh data.
 */
export async function claimEditLock(memberId: string, token: string | null | undefined, userId: string): Promise<boolean> {
  if (!token) return false;
  const rows = await db.update(locks)
    .set({ version: sql`${locks.version} + 1`, savedToken: token, expiresAt: TTL })
    .where(and(eq(locks.memberId, memberId), eq(locks.token, token), eq(locks.userId, userId)))
    .returning({ id: locks.memberId });
  return rows.length > 0;
}

/** Versi data saat ini — baca SEBELUM membaca datanya. */
export async function getEditVersion(memberId: string): Promise<number> {
  const [row] = await db.select({ version: locks.version }).from(locks).where(eq(locks.memberId, memberId));
  return row?.version ?? 0;
}

/**
 * Untuk penulis yang bukan form berkunci (import, ubah nama, aktivasi akun): naikkan versi dan
 * batalkan kunci lama supaya form yang sudah terbuka tidak menimpa. false = sedang diedit orang lain.
 */
export async function bumpEditVersion(memberId: string, actorUserId: string, force = false): Promise<boolean> {
  const voided = { token: "", userId: "", savedToken: null, expiresAt: sql`now() - interval '1 second'` };
  const rows = await db.insert(locks)
    .values({ memberId, ...voided, version: 1 })
    .onConflictDoUpdate({
      target: locks.memberId,
      set: { ...voided, version: sql`${locks.version} + 1` },
      setWhere: force ? undefined : sql`${locks.expiresAt} < now() OR ${locks.userId} = ${actorUserId}`,
    })
    .returning({ id: locks.memberId });
  return rows.length > 0;
}

/** Varian untuk route `/api/akun/*`: token dikirim lewat header `x-edit-token`. */
export async function claimFromRequest(req: Request, memberId: string): Promise<boolean> {
  const session = await auth.api.getSession({ headers: req.headers });
  return !!session?.user?.id && claimEditLock(memberId, req.headers.get("x-edit-token"), session.user.id);
}
