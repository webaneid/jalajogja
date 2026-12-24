import "server-only";

// Kode aktivasi / reset akun anggota (ADR-0006, docs/arsitektur-anggota-upgrade.md § 7.3).
// issueActivationCode: PEMANGGIL wajib sudah memeriksa izin. redeemActivationCode: publik, kode = buktinya.

import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db, members, contacts, user, account, session, accountActivationCodes as codes } from "@jalajogja/db";
import { bumpEditVersion } from "@/lib/member-lock.server";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // tanpa 0/O, 1/I/L
export const CODE_HOURS = 24;
const MAX_ATTEMPTS = 5;
export const CODE_INVALID_MESSAGE = "Kode salah atau sudah tidak berlaku. Minta kode baru ke pengurus.";

const hash = (memberId: string, code: string) =>
  createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(`${memberId}:${code}`).digest("hex");

export const normalizeCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Terbitkan kode baru (menggantikan yang lama). Nilai asli hanya ada di hasil ini. */
export async function issueActivationCode(memberId: string, createdBy: string): Promise<{ code: string; linkId: string }> {
  const [m] = await db.select({ userId: members.betterAuthUserId }).from(members).where(eq(members.id, memberId));
  const linkId = randomUUID();
  const code = Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const values = {
    codeHash: hash(memberId, code), linkId, userAtIssue: m?.userId ?? null, expiresAt: sql`now() + make_interval(hours => ${CODE_HOURS})`,
    attempts: 0, createdBy, createdAt: sql`now()`,
  };
  await db.insert(codes).values({ memberId, ...values }).onConflictDoUpdate({ target: codes.memberId, set: values });
  return { code, linkId };
}

export type RedeemResult = { ok: true; email: string } | { ok: false; error: string };

/** Tukar kode dengan password baru: buat akun bila belum ada, atau ganti password + cabut sesi. */
export async function redeemActivationCode(p: {
  linkId: string; code: string; password: string; email?: string;
}): Promise<RedeemResult> {
  const fail = (error = CODE_INVALID_MESSAGE) => ({ ok: false as const, error });
  if (p.password.length < 8 || p.password.length > 128) return fail("Password minimal 8 karakter.");

  // Percobaan dihitung dalam satu UPDATE SEBELUM dibandingkan — tebakan paralel tidak bisa melewati batas
  const [row] = await db.update(codes)
    .set({ attempts: sql`${codes.attempts} + 1` })
    .where(and(eq(codes.linkId, p.linkId), lt(codes.attempts, MAX_ATTEMPTS), sql`${codes.expiresAt} > now()`))
    .returning({ codeHash: codes.codeHash, memberId: codes.memberId, userAtIssue: codes.userAtIssue });
  if (!row) return fail();
  const memberId = row.memberId;
  const given = Buffer.from(hash(memberId, normalizeCode(p.code)), "hex");
  if (!timingSafeEqual(given, Buffer.from(row.codeHash, "hex"))) return fail();

  const [member] = await db
    .select({ name: members.name, userId: members.betterAuthUserId, contactId: members.contactId, email: contacts.email })
    .from(members)
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(members.id, memberId));
  // Akun ditautkan / diganti setelah kode terbit → kode tidak berlaku lagi
  if (!member || member.userId !== row.userAtIssue) return fail();
  // Isian form yang salah (kode sudah benar) tidak memakan jatah percobaan
  const refund = () => db.update(codes).set({ attempts: sql`${codes.attempts} - 1` }).where(eq(codes.linkId, p.linkId));

  // Akun baru: email kontak dipakai apa adanya; isian form hanya bila kontak belum punya email
  const email = (member.email || p.email || "").trim().toLowerCase();
  if (!member.userId) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { await refund(); return fail("Email belum terdaftar. Isi email yang akan dipakai untuk login."); }
    const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
    if (taken) { await refund(); return fail("Email ini sudah dipakai akun lain. Hubungi pengurus."); }
  }

  const password = await hashPassword(p.password);
  let wroteEmail = false;
  const result = await db.transaction(async (tx): Promise<RedeemResult> => {
    // Sekali pakai: hanya satu permintaan yang berhasil menghapus baris kodenya
    const used = await tx.delete(codes)
      .where(and(eq(codes.memberId, memberId), eq(codes.codeHash, row.codeHash)))
      .returning({ id: codes.memberId });
    if (!used.length) return fail();

    let userId = member.userId;
    if (!userId) {
      userId = randomUUID();
      await tx.insert(user).values({ id: userId, name: member.name.trim(), email });
      // Hanya menautkan bila masih belum punya akun; kalau tidak, batalkan seluruh transaksi
      const linked = await tx.update(members).set({ betterAuthUserId: userId, updatedAt: new Date() })
        .where(and(eq(members.id, memberId), isNull(members.betterAuthUserId)))
        .returning({ id: members.id });
      if (!linked.length) throw new Error("Akun anggota sudah ditautkan");
      if (!member.email) {
        if (member.contactId) await tx.update(contacts).set({ email, updatedAt: new Date() }).where(eq(contacts.id, member.contactId));
        else {
          const [c] = await tx.insert(contacts).values({ email }).returning({ id: contacts.id });
          await tx.update(members).set({ contactId: c.id }).where(eq(members.id, memberId));
        }
        wroteEmail = true;
      }
    }

    const updated = await tx.update(account).set({ password, updatedAt: new Date() })
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .returning({ id: account.id });
    if (!updated.length)
      await tx.insert(account).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password });
    await tx.delete(session).where(eq(session.userId, userId));
    // Pemulihan akun juga mencabut sambungan Google: pemiliknya harus menyambung ulang dengan password baru
    await tx.delete(account).where(and(eq(account.userId, userId), eq(account.providerId, "google")));
    await tx.update(user).set({ emailVerified: false, updatedAt: new Date() }).where(eq(user.id, userId));

    const [u] = await tx.select({ email: user.email }).from(user).where(eq(user.id, userId));
    return { ok: true as const, email: u.email };
  });
  // Setelah commit (koneksi lain akan menunggu kunci baris anggota): form admin yang terbuka jangan menimpa email
  if (result.ok && wroteEmail) await bumpEditVersion(memberId, "", true);
  return result;
}
