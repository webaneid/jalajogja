import "server-only";

// Masuk dengan Google — docs/arsitektur-login-google.md § 3.
// PEMANGGIL wajib sudah memverifikasi ID token Google DAN email_verified.
import { and, eq } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { db, user, account } from "@jalajogja/db";

export type GoogleIdentity = { sub: string; email: string; emailAuthoritative: boolean };
export type Proof = { password?: string };
export type GoogleLoginStatus = "ready" | "no_account" | "need_confirm" | "wrong_password";

/** Menentukan boleh tidaknya lanjut masuk; menyiapkan penyambungan akun lama bila buktinya cukup. */
export async function prepareGoogleLogin(identity: GoogleIdentity, proof: Proof = {}): Promise<GoogleLoginStatus> {
  const [linked] = await db.select({ id: account.id }).from(account)
    .where(and(eq(account.providerId, "google"), eq(account.accountId, identity.sub))).limit(1);
  if (linked) return "ready";

  const [found] = await db.select({ id: user.id, emailVerified: user.emailVerified }).from(user)
    .where(eq(user.email, identity.email.toLowerCase())).limit(1);
  if (!found) return "no_account";
  if (found.emailVerified && identity.emailAuthoritative) return "ready";

  // Email akun belum pernah diverifikasi, atau Google tidak menjamin kepemilikannya: bisa jadi didaftarkan orang lain memakai email korban,
  // jadi hanya disambung bila tahu passwordnya. Lupa → pakai "Lupa password" dulu (tidak ada jalan pintas:
  // membuang password saja tidak membuang nomor HP milik pendaftar yang masih bisa dipakai login OTP).
  const [credential] = await db.select({ password: account.password }).from(account)
    .where(and(eq(account.userId, found.id), eq(account.providerId, "credential"))).limit(1);
  if (!credential?.password || !proof.password) return "need_confirm";
  if (!(await verifyPassword({ hash: credential.password, password: proof.password }))) return "wrong_password";
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, found.id));
  return "ready";
}
