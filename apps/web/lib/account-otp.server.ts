import "server-only";

// Cadangan email untuk OTP akun bila WhatsApp mati/gagal. Selalu email PLATFORM: SMTP tenant bisa dibaca pengurus.
import { eq } from "drizzle-orm";
import { db, user, members, contacts } from "@jalajogja/db";
import { sendPlatformMail } from "@/lib/mail";
import { findUserByPhone } from "@/lib/find-user-by-phone";

/** Alamat TERCATAT, tidak pernah dari input: klaim = email data anggota; login/reset = email login. */
async function otpEmailFor(phone: string, claimMemberId?: string): Promise<string | null> {
  if (claimMemberId) {
    const [m] = await db.select({ email: contacts.email }).from(members)
      .innerJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, claimMemberId)).limit(1);
    return m?.email ?? null;
  }
  const userId = await findUserByPhone(phone);
  if (!userId) return null;
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, userId)).limit(1);
  return u?.email ?? null;
}

export async function sendAccountOtpEmail(p: {
  phone: string; claimMemberId?: string; code: string; orgName: string; minutes: number;
}): Promise<boolean> {
  const to = await otpEmailFor(p.phone, p.claimMemberId);
  if (!to) return false;
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const sent = await sendPlatformMail({
    to,
    fromName: p.orgName,
    subject: `Kode verifikasi ${p.orgName}`,
    html: `<p>Kode verifikasi akun Anda di <strong>${esc(p.orgName)}</strong>:</p>
      <p style="font-size:24px;font-weight:bold;letter-spacing:4px">${esc(p.code)}</p>
      <p>Berlaku ${p.minutes} menit. Jangan bagikan kode ini kepada siapa pun.</p>`,
  });
  return sent.ok;
}
