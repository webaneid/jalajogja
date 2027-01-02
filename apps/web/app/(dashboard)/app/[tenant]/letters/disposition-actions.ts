"use server";

// Disposisi (tindak lanjut / pemberitahuan) dan kirim surat ke anggota. docs/audit-surat-2026-12.md paket 3.

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";
import { actorName, canSeeLetter, logLetter } from "@/lib/letter-access.server";
import { canReceiveLetter, memberContact, sendDisposition } from "@/lib/letter-notify.server";

const MAX_PER_LETTER = 10;
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Result = { success: true; message?: string } | { success: false; error: string };

export type DispositionInput = {
  memberId: string;
  kind: "tindak_lanjut" | "pemberitahuan";
  instruction?: string;
  dueDate?: string;
  channel: "none" | "whatsapp" | "email";
};

/** Mengirim dan mencabut disposisi: izin Edit surat (admin, ketua, sekretaris). */
async function gate(slug: string, letterId: string) {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "surat") || !UUID.test(letterId)) return null;
  const tenant = createTenantDb(slug);
  const [letter] = await tenant.db.select().from(tenant.schema.letters)
    .where(eq(tenant.schema.letters.id, letterId)).limit(1);
  // Kiriman yang belum diterima belum bisa didisposisikan
  return letter && !(letter.type === "incoming" && letter.interTenantStatus === "pending") ? { access, tenant, letter } : null;
}

const refresh = (slug: string) => revalidatePath(`/app/${slug}/letters`, "layout");

export async function addDispositionsAction(slug: string, letterId: string, items: DispositionInput[]): Promise<Result> {
  const g = await gate(slug, letterId);
  if (!g) return { success: false, error: "Akses ditolak." };
  const { access, tenant, letter } = g;
  const { db: tdb, schema } = tenant;
  if (!items.length) return { success: false, error: "Pilih minimal satu penerima." };
  const actor = await actorName(access);
  // Semua penerima diperiksa dulu — tidak ada yang tersimpan setengah jalan
  const wanted = new Map(items.slice(0, MAX_PER_LETTER).filter((i) => UUID.test(i.memberId)).map((i) => [i.memberId, i]));
  const names = new Map<string, string>();
  for (const memberId of wanted.keys()) {
    const contact = (await canReceiveLetter(slug, access.tenant, memberId)) ? await memberContact(memberId) : null;
    if (!contact) return { success: false, error: "Ada penerima yang bukan anggota aktif atau pengurus organisasi ini." };
    names.set(memberId, contact.name);
  }

  // Baris surat dikunci: batas penerima tidak bisa dilewati lewat dua permintaan sekaligus
  const saved = await tdb.transaction(async (tx) => {
    await tx.select({ id: schema.letters.id }).from(schema.letters).where(eq(schema.letters.id, letterId)).for("update");
    const current = await tx.select({ memberId: schema.letterDispositions.memberId }).from(schema.letterDispositions)
      .where(eq(schema.letterDispositions.letterId, letterId));
    const fresh = [...wanted.values()].filter((i) => !current.some((c) => c.memberId === i.memberId));
    if (current.length + fresh.length > MAX_PER_LETTER) return "penuh" as const;
    if (!fresh.length) return [];
    return tx.insert(schema.letterDispositions).values(fresh.map((i) => ({
      letterId, memberId: i.memberId,
      kind: i.kind === "tindak_lanjut" ? "tindak_lanjut" as const : "pemberitahuan" as const,
      instruction: i.instruction?.trim().slice(0, 1000) || null,
      dueDate: i.dueDate && DATE.test(i.dueDate) ? i.dueDate : null,
      channel: (["whatsapp", "email"] as const).find((c) => c === i.channel) ?? "none" as const,
      token: randomBytes(32).toString("hex"),
      tokenExpiresAt: new Date(Date.now() + TTL_MS),
      createdBy: access.tenantUser.id,
    }))).returning();
  });
  if (saved === "penuh") {
    return { success: false, error: `Maksimal ${MAX_PER_LETTER} penerima per surat. Untuk massal pakai Kirim Massal (email).` };
  }
  if (!saved.length) return { success: false, error: "Penerima sudah ada di daftar." };

  const failed: string[] = [];
  for (const row of saved) {
    const name = names.get(row.memberId)!;
    await logLetter(tenant, letterId, actor, row.kind === "tindak_lanjut" ? "Disposisi tindak lanjut" : "Pemberitahuan", name);
    if (row.channel === "none") continue;
    // Batas dihitung per pesan, bukan per klik
    const ok = checkRateLimit(`disposisi:${slug}`, 100, 60 * 60_000).allowed
      && await sendDisposition(slug, { ...row, subject: letter.subject, sender: letter.sender });
    if (ok) await tdb.update(schema.letterDispositions).set({ notifiedAt: new Date() }).where(eq(schema.letterDispositions.id, row.id));
    else failed.push(name);
  }
  refresh(slug);
  return { success: true, message: failed.length ? `Tersimpan, tetapi notifikasi gagal ke: ${failed.join(", ")}. Salin tautannya atau kirim ulang.` : "Tersimpan." };
}

/** Kirim ulang: token baru (tautan lama mati), hitungan salah direset. */
export async function resendDispositionAction(slug: string, letterId: string, id: string): Promise<Result> {
  const g = await gate(slug, letterId);
  if (!g || !UUID.test(id)) return { success: false, error: "Akses ditolak." };
  const { tenant, letter } = g;
  const t = tenant.schema.letterDispositions;
  if (!checkRateLimit(`disposisi-ulang:${id}`, 3, 10 * 60_000).allowed) return { success: false, error: "Tunggu beberapa menit." };

  const [row] = await tenant.db.update(t)
    .set({ token: randomBytes(32).toString("hex"), tokenExpiresAt: new Date(Date.now() + TTL_MS), failedAttempts: 0 })
    .where(and(eq(t.id, id), eq(t.letterId, letterId))).returning();
  if (!row) return { success: false, error: "Tidak ditemukan." };
  if (row.channel === "none") { refresh(slug); return { success: true, message: "Tautan diperbarui." }; }
  const ok = await sendDisposition(slug, { ...row, subject: letter.subject, sender: letter.sender });
  if (ok) await tenant.db.update(t).set({ notifiedAt: new Date() }).where(eq(t.id, id));
  refresh(slug);
  return ok ? { success: true, message: "Notifikasi dikirim ulang." } : { success: false, error: "Notifikasi gagal terkirim." };
}

export async function removeDispositionAction(slug: string, letterId: string, id: string): Promise<Result> {
  const g = await gate(slug, letterId);
  if (!g || !UUID.test(id)) return { success: false, error: "Akses ditolak." };
  const t = g.tenant.schema.letterDispositions;
  const [row] = await g.tenant.db.delete(t).where(and(eq(t.id, id), eq(t.letterId, letterId))).returning({ memberId: t.memberId });
  if (row) {
    const c = await memberContact(row.memberId);
    await logLetter(g.tenant, letterId, await actorName(g.access), "Penerima dicabut", c?.name);
  }
  refresh(slug);
  return { success: true };
}

/** Selesai: oleh pengurus berizin Edit, atau penerimanya sendiri yang login dashboard. */
export async function completeDispositionAction(slug: string, letterId: string, id: string, note: string): Promise<Result> {
  const access = await getTenantAccess(slug);
  if (!access || !UUID.test(letterId) || !UUID.test(id)) return { success: false, error: "Akses ditolak." };
  const tenant = createTenantDb(slug);
  if (!(await canSeeLetter(tenant, access, letterId))) return { success: false, error: "Akses ditolak." };
  const t = tenant.schema.letterDispositions;
  const own = access.tenantUser.memberId;
  const mine = canEdit(access.tenantUser, "surat") ? undefined : own ? eq(t.memberId, own) : null;
  if (mine === null) return { success: false, error: "Akses ditolak." };

  const [row] = await tenant.db.update(t)
    .set({ doneAt: new Date(), doneNote: note.trim().slice(0, 1000) || null })
    .where(and(eq(t.id, id), eq(t.letterId, letterId), isNull(t.doneAt), mine))
    .returning({ id: t.id });
  if (!row) return { success: false, error: "Tidak ditemukan atau sudah selesai." };
  await logLetter(tenant, letterId, await actorName(access), "Tindak lanjut selesai", note);
  refresh(slug);
  return { success: true };
}
