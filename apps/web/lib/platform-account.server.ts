import "server-only";

// Akun Jalakarta (daftar di domain platform) — docs/rencana-pendaftaran-tenant.md § Tahap 2.
// PEMANGGIL wajib sudah membuktikan email dikuasai pendaftar (tautan email, atau Google yang menjamin emailnya).
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, user, account, members, contacts, profiles, platformSettings, verification, termsAcceptances } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { findMemberByEmail } from "@/lib/google-register.server";
import { normalizePhone } from "@/lib/phone";
import { phoneTaken } from "@/lib/find-user-by-phone";
import { bumpEditVersion } from "@/lib/member-lock.server";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidEmailAddress, sendPlatformMail } from "@/lib/mail";
import { escapeHtml } from "@/lib/certificate-safety";
import { LEGAL_VERSION } from "@/lib/legal";

export async function getPlatformIdentity() {
  const [row] = await db.select().from(platformSettings).where(eq(platformSettings.id, "default")).limit(1);
  return {
    name:     row?.brandName ?? "Jalakarta",
    logoUrl:  row?.brandLogoUrl ?? null,
    color:    row?.brandColor ?? "#2563eb",
    email:    row?.contactEmail ?? null,
    whatsapp: row?.contactWhatsapp ?? null,
    address:  row?.contactAddress ?? null,
  };
}

const identifierOf = (token: string) => `platform-signup:${createHash("sha256").update(token).digest("hex")}`;
export const appUrl = () => (process.env.BETTER_AUTH_URL ?? "https://jalakarta.com").replace(/\/$/, "");

/** Kirim tautan pendaftaran. Tidak membocorkan apakah email sudah terdaftar. */
export async function requestSignup(rawEmail: string): Promise<"sent" | "invalid" | "too_many"> {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmailAddress(email)) return "invalid";
  if (!checkRateLimit(`daftar-email:${email}`, 3, 15 * 60_000).allowed) return "too_many";

  const { name } = await getPlatformIdentity();
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
  let body: string;
  if (found) {
    body = `<p>Email ini sudah punya akun ${escapeHtml(name)}. Silakan masuk:</p>
      <p><a href="${appUrl()}/masuk">${appUrl()}/masuk</a></p>
      <p>Lupa kata sandi? <a href="${appUrl()}/masuk/lupa-password">Buat yang baru</a>.</p>`;
  } else {
    const token = randomBytes(32).toString("hex");
    await db.insert(verification).values({
      id: crypto.randomUUID(), identifier: identifierOf(token), value: email,
      expiresAt: new Date(Date.now() + 60 * 60_000),
    });
    const url = `${appUrl()}/daftar/lanjut?token=${token}`;
    body = `<p>Klik tautan ini untuk melanjutkan pendaftaran di ${escapeHtml(name)} (berlaku 1 jam):</p>
      <p><a href="${url}">${url}</a></p>
      <p>Kalau Anda tidak meminta ini, abaikan saja.</p>`;
  }
  // Tidak ditunggu: lama respons tidak boleh membedakan email terdaftar dari yang tidak
  void sendPlatformMail({ to: email, subject: `Pendaftaran ${name}`, html: body })
    .then((r) => { if (!r.ok) console.error("[daftar] email gagal:", r.error); });
  return "sent";
}

export async function emailFromSignupToken(token: string): Promise<string | null> {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const [row] = await db.select({ email: verification.value }).from(verification)
    .where(and(eq(verification.identifier, identifierOf(token)), gt(verification.expiresAt, new Date()))).limit(1);
  return row?.email ?? null;
}

export async function consumeSignupToken(token: string) {
  await db.delete(verification).where(eq(verification.identifier, identifierOf(token)));
}

export type ProvenEmail = { email: string; name: string; googleSub?: string };

/** Data anggota lama yang boleh diklaim pemilik email ini. */
export async function checkSignup(p: ProvenEmail) {
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.email, p.email)).limit(1);
  if (found) return { status: "has_account" as const };
  const member = await findMemberByEmail({ email: p.email, emailAuthoritative: true, sub: "", name: "" });
  if (member.taken) return { status: "has_account" as const };
  if (member.protected) return { status: "member_protected" as const };
  return {
    status: "new" as const,
    email:  p.email,
    name:   p.name,
    claim:  member.claim
      ? { name: member.claim.name, graduationYear: member.claim.graduationYear, hasPhone: member.claim.hasPhone }
      : null,
  };
}

export type SignupInput = { name: string; whatsapp: string; claim: boolean; agreed: boolean; password?: string };
export type SignupError =
  | "consent" | "name" | "phone" | "phone_taken" | "too_short" | "has_account" | "member_protected" | "claim_gone";

export async function createPlatformAccount(p: ProvenEmail, input: SignupInput): Promise<SignupError | null> {
  if (!input.agreed) return "consent";
  const checked = await checkSignup(p);
  if (checked.status !== "new") return checked.status;

  const member = await findMemberByEmail({ email: p.email, emailAuthoritative: true, sub: "", name: "" });
  const claim = input.claim ? member.claim : null;
  if (input.claim && !claim) return "claim_gone";

  const name = claim?.name ?? input.name.trim().slice(0, 150);
  if (!name) return "name";
  // Akun publik lama ber-email sama (belum berakun login) disambung, bukan dibuat ganda
  const [profile] = claim ? [] : await db.select({ id: profiles.id }).from(profiles)
    .where(and(eq(profiles.email, p.email), isNull(profiles.betterAuthUserId), isNull(profiles.deletedAt))).limit(1);
  // Data lama yang sudah bernomor dipertahankan: nomor isian belum diverifikasi, tidak boleh menimpanya
  // Akun publik lama yang disambung: nomornya SELALU diganti isian pendaftar — nomor lama bisa milik orang lain
  // dan nomor dipakai untuk masuk lewat kode OTP.
  const needPhone = !claim?.hasPhone;
  const phone = needPhone ? normalizePhone(input.whatsapp) ?? "" : "";
  if (needPhone) {
    if (!/^\+\d{9,15}$/.test(phone)) return "phone";
    if (await phoneTaken(phone, { memberId: claim?.id, profileId: profile?.id })) return "phone_taken";
  }
  const password = input.password ?? "";
  if (!p.googleSub && (password.length < 8 || password.length > 128)) return "too_short";

  const context = await auth.$context;
  const created = await context.internalAdapter.createUser(
    { name, email: p.email, emailVerified: true }, { method: "email-password" },
  );
  try {
    await context.internalAdapter.linkAccount(p.googleSub
      ? { userId: created.id, providerId: "google", accountId: p.googleSub }
      : { userId: created.id, providerId: "credential", accountId: created.id, password: await context.password.hash(password) });

    if (claim) {
      // Sekali jalan: dua permintaan bersamaan tidak bisa mengklaim baris yang sama
      await db.transaction(async (tx) => {
        const [row] = await tx.update(members).set({ betterAuthUserId: created.id, updatedAt: new Date() })
          .where(and(eq(members.id, claim.id), isNull(members.betterAuthUserId))).returning({ id: members.id });
        if (!row) throw new Error("claim_gone");
        if (phone) await tx.update(contacts).set({ whatsapp: phone, updatedAt: new Date() }).where(eq(contacts.id, claim.contactId!));
      });
      await bumpEditVersion(claim.id, "", true);
    } else if (profile) {
      await db.update(profiles).set({ betterAuthUserId: created.id, phone, whatsapp: phone, updatedAt: new Date() })
        .where(eq(profiles.id, profile.id));
    } else {
      await db.insert(profiles).values({ name, email: p.email, phone, whatsapp: phone, betterAuthUserId: created.id });
    }
    await db.insert(termsAcceptances).values({ userId: created.id, version: LEGAL_VERSION, context: "daftar" });
    return null;
  } catch (err) {
    // Jangan tinggalkan akun login tanpa data
    await db.delete(account).where(eq(account.userId, created.id));
    await db.delete(user).where(eq(user.id, created.id));
    if (err instanceof Error && err.message === "claim_gone") return "claim_gone";
    // Dua pendaftaran bersamaan: email atau nomor sudah terpakai
    if ((err as { code?: string }).code === "23505") return "phone_taken";
    throw err;
  }
}
