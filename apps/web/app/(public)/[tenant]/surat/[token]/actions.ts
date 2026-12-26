"use server";

import { timingSafeEqual } from "crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { checkRateLimit } from "@/lib/rate-limit";
import { logLetter } from "@/lib/letter-access.server";
import { isUnlocked, loadLetterLink, setLetterCookie, LINK_MAX_ATTEMPTS } from "@/lib/letter-link.server";

type Result = { ok: true } | { ok: false; error: string };

async function limited(prefix: string): Promise<boolean> {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return !checkRateLimit(`${prefix}:${ip}`, 20, 10 * 60_000).allowed;
}

export async function unlockLetterAction(slug: string, token: string, pin: string): Promise<Result> {
  if (await limited("surat-unlock")) return { ok: false, error: "Terlalu banyak percobaan. Coba lagi nanti." };
  const link = await loadLetterLink(slug, token);
  if (!link || !link.pin) return { ok: false, error: "Tautan tidak berlaku." };

  // Hitung percobaan secara atomik SEBELUM membandingkan — tebakan paralel tidak melewati batas
  const t = link.tenant.schema.letterDispositions;
  const [att] = await link.tenant.db.update(t).set({ failedAttempts: sql`${t.failedAttempts} + 1` })
    .where(and(eq(t.id, link.row.id), lt(t.failedAttempts, LINK_MAX_ATTEMPTS))).returning({ n: t.failedAttempts });
  if (!att) return { ok: false, error: "Tautan terkunci karena terlalu banyak salah. Minta pengirim mengirim ulang." };

  const a = Buffer.from((pin ?? "").replace(/\D/g, "")), b = Buffer.from(link.pin);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, error: `Salah. Sisa percobaan: ${LINK_MAX_ATTEMPTS - att.n}.` };
  }
  await link.tenant.db.update(t).set({ failedAttempts: 0 }).where(eq(t.id, link.row.id));
  await setLetterCookie(link.row);
  revalidatePath(`/${slug}/surat/${token}`);
  return { ok: true };
}

export async function completeByLinkAction(slug: string, token: string, note: string): Promise<Result> {
  if (await limited("surat-selesai")) return { ok: false, error: "Terlalu banyak permintaan." };
  const link = await loadLetterLink(slug, token);
  if (!link || !(await isUnlocked(link))) return { ok: false, error: "Sesi berakhir. Muat ulang halaman." };
  if (link.row.kind !== "tindak_lanjut") return { ok: false, error: "Surat ini hanya pemberitahuan." };
  const t = link.tenant.schema.letterDispositions;
  const [row] = await link.tenant.db.update(t)
    .set({ doneAt: new Date(), doneNote: note.trim().slice(0, 1000) || null })
    .where(and(eq(t.id, link.row.id), isNull(t.doneAt))).returning({ id: t.id });
  if (!row) return { ok: false, error: "Sudah ditandai selesai." };
  await logLetter(link.tenant, link.row.letterId, link.recipientName, "Tindak lanjut selesai", note);
  revalidatePath(`/${slug}/surat/${token}`);
  return { ok: true };
}
