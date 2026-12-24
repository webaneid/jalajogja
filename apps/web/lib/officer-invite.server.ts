import "server-only";

// Undangan pengurus: buat/perbarui token + email otomatis. TIDAK memakai gateway WhatsApp
// (hemat token) — admin menyalin link atau membuka WhatsApp miliknya sendiri.
// PEMANGGIL wajib sudah memeriksa izin, keanggotaan, dan syarat pengurus. Penerimaan hanya oleh akun anggota itu.

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { createTenantDb, db, members, contacts } from "@jalajogja/db";

export type OfficerInvite = {
  inviteId: string; token: string; url: string; phone: string | null; emailedTo?: string;
};

export async function createOfficerInvite(p: {
  slug: string;
  memberId: string;
  role: "ketua" | "sekretaris" | "bendahara" | "custom";
  customRoleId: string | null;
  createdBy: string;
  deliveryMethod: "email" | "manual";
}): Promise<OfficerInvite> {
  const tenantClient = createTenantDb(p.slug);
  const { db: tenantDb, schema } = tenantClient;

  const [member] = await db
    .select({ name: members.name, email: contacts.email, phone: contacts.phone, whatsapp: contacts.whatsapp })
    .from(members)
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(members.id, p.memberId))
    .limit(1);
  const email = member?.email ?? null;

  const token = randomUUID();
  const values = {
    role: p.role, customRoleId: p.customRoleId, token, email,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    acceptedAt: null, deliveryMethod: p.deliveryMethod, createdBy: p.createdBy,
  };
  const [existing] = await tenantDb
    .select({ id: schema.tenantInvites.id })
    .from(schema.tenantInvites)
    .where(eq(schema.tenantInvites.memberId, p.memberId))
    .limit(1);
  let inviteId: string;
  if (existing) {
    await tenantDb.update(schema.tenantInvites).set(values).where(eq(schema.tenantInvites.id, existing.id));
    inviteId = existing.id;
  } else {
    const [row] = await tenantDb.insert(schema.tenantInvites)
      .values({ memberId: p.memberId, ...values })
      .returning({ id: schema.tenantInvites.id });
    inviteId = row.id;
  }

  const { waAppUrl, resolveOrgName } = await import("@/lib/wa-notify");
  const url = await waAppUrl(p.slug, `/invite?token=${encodeURIComponent(token)}`);

  // Email = data kontak anggota (bukan input request); gagal kirim tidak membatalkan undangan
  let emailedTo: string | undefined;
  if (email) {
    try {
      const { sendMailForTenant } = await import("@/lib/mail-dispatch.server");
      const orgName = await resolveOrgName(tenantClient, p.slug);
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const sent = await sendMailForTenant(tenantClient, {
        to: email,
        subject: `Undangan mengelola ${orgName}`,
        html: `<p>Assalamu'alaikum ${esc(member?.name ?? "")},</p>
          <p>Anda diundang untuk ikut mengelola <strong>${esc(orgName)}</strong>.</p>
          <p><a href="${esc(url)}">Terima undangan</a></p>
          <p>Bila belum pernah login, klaim dan verifikasi akun anggota Anda dulu (petunjuk ada di halaman undangan).</p>
          <p>Tautan berlaku 7 hari. Abaikan email ini bila Anda tidak merasa diundang.</p>`,
      });
      if (sent.ok) emailedTo = email;
    } catch (err) {
      console.error("[createOfficerInvite] gagal kirim email undangan:", err);
    }
  }

  return { inviteId, token, url, phone: member?.whatsapp || member?.phone || null, emailedTo };
}
