import "server-only";

// Undangan pengurus: buat/perbarui token + email otomatis. TIDAK memakai gateway WhatsApp
// (hemat token) — admin menyalin link atau membuka WhatsApp miliknya sendiri.
// PEMANGGIL wajib sudah memeriksa izin, keanggotaan, dan syarat pengurus. Penerimaan hanya oleh akun anggota itu.

import { activeUser } from "@/lib/tenant-user";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { createTenantDb, db, members, contacts } from "@jalajogja/db";
import { isOfficerEligible, OFFICER_NOT_ELIGIBLE_MESSAGE } from "@/lib/officer-eligibility.server";
import { isOfficerRole, INVALID_ROLE_MESSAGE } from "@/lib/permissions";

export type OfficerInvite = {
  inviteId: string; token: string; url: string; phone: string | null; emailedTo?: string;
};

export async function createOfficerInvite(p: {
  slug: string;
  memberId: string;
  role: "ketua" | "sekretaris" | "bendahara" | "custom" | "divisi";
  customRoleId: string | null;
  createdBy: string;
  deliveryMethod: "email" | "manual";
  inviteId?: string; // kirim ulang: perbarui baris ini persis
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
    .where(p.inviteId ? eq(schema.tenantInvites.id, p.inviteId) : eq(schema.tenantInvites.memberId, p.memberId))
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

/** Email kontak sekarang beda dari alamat yang dipakai saat undangan dibuat (§ 16). */
export function inviteEmailChanged(sentTo: string | null, current: string | null): boolean {
  const n = (v: string | null) => v?.trim().toLowerCase() || "";
  return n(sentTo) !== n(current);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Token baru (link lama mati) untuk undangan yang belum diterima. PEMANGGIL wajib sudah memeriksa izin. */
export async function resendOfficerInvite(p: {
  tenant: { id: string; slug: string; tenantType: string };
  inviteId: string;
  createdBy: string;
}): Promise<({ success: true } & OfficerInvite) | { success: false; error: string }> {
  const notFound = { success: false as const, error: "Undangan tidak ditemukan atau sudah diterima." };
  if (!UUID_RE.test(p.inviteId)) return notFound;
  const { db: tenantDb, schema } = createTenantDb(p.tenant.slug);
  const [invite] = await tenantDb.select().from(schema.tenantInvites)
    .where(eq(schema.tenantInvites.id, p.inviteId)).limit(1);
  if (!invite?.memberId || invite.acceptedAt) return notFound;
  if (!isOfficerRole(invite.role) || (invite.role === "custom" && !invite.customRoleId))
    return { success: false, error: INVALID_ROLE_MESSAGE };
  if (!(await isOfficerEligible(p.tenant, invite.memberId)))
    return { success: false, error: OFFICER_NOT_ELIGIBLE_MESSAGE };
  const [aktif] = await tenantDb.select({ id: schema.users.id }).from(schema.users)
    .where(and(eq(schema.users.memberId, invite.memberId), activeUser(schema))).limit(1);
  if (aktif) return { success: false, error: "Anggota ini sudah memiliki akses dashboard." };

  const result = await createOfficerInvite({
    slug: p.tenant.slug, memberId: invite.memberId, role: invite.role, customRoleId: invite.customRoleId,
    createdBy: p.createdBy, deliveryMethod: invite.deliveryMethod, inviteId: invite.id,
  });
  return { success: true, ...result };
}
