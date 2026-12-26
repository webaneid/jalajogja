import "server-only";

// Cadangan email untuk OTP KLAIM akun anggota bila WhatsApp mati/gagal. Login & reset TIDAK boleh lewat email:
// nomor HP akun tidak diverifikasi, jadi email akun tidak membuktikan kepemilikan nomor (audit-akun-2026-12 K1).
// Selalu email PLATFORM: SMTP tenant bisa dibaca pengurus.
import { eq } from "drizzle-orm";
import { db, members, contacts } from "@jalajogja/db";
import { sendPlatformMail } from "@/lib/mail";

export async function sendClaimOtpEmail(p: {
  claimMemberId: string; code: string; orgName: string; minutes: number;
}): Promise<boolean> {
  // Alamat TERCATAT di data anggota, tidak pernah dari input
  const [m] = await db.select({ email: contacts.email }).from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, p.claimMemberId)).limit(1);
  const to = m?.email;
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
