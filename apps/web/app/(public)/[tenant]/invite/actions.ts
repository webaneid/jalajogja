"use server";

import { activeUser, grantUser } from "@/lib/tenant-user";
import { isOfficerEligible, OFFICER_NOT_ELIGIBLE_MESSAGE } from "@/lib/officer-eligibility.server";
import { isOfficerRole, INVALID_ROLE_MESSAGE } from "@/lib/permissions";
import { eq, and, isNull } from "drizzle-orm";
import { createTenantDb, db, tenants, members } from "@jalajogja/db";
import { getCurrentSession } from "@/lib/tenant";

type AcceptResult =
  | { success: true; slug: string }
  | { success: false; error: string };

/**
 * Terima undangan — user sudah login saat action ini dipanggil.
 * Verifikasi token → buat row di tenant.users → tandai invite accepted.
 */
export async function acceptInviteAction(
  slug: string,
  token: string
): Promise<AcceptResult> {
  const session = await getCurrentSession();
  if (!session?.user) return { success: false, error: "Anda harus login terlebih dahulu." };

  // Validasi tenant
  const [tenant] = await db
    .select({ id: tenants.id, isActive: tenants.isActive, tenantType: tenants.tenantType })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (!tenant || !tenant.isActive) return { success: false, error: "Organisasi tidak ditemukan." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  // Cari invite
  const [invite] = await tenantDb
    .select()
    .from(schema.tenantInvites)
    .where(eq(schema.tenantInvites.token, token))
    .limit(1);

  if (!invite) return { success: false, error: "Link undangan tidak valid." };
  if (invite.acceptedAt) return { success: false, error: "Undangan ini sudah digunakan." };
  if (!isOfficerRole(invite.role)) return { success: false, error: INVALID_ROLE_MESSAGE };
  if (new Date(invite.expiresAt) < new Date()) {
    return { success: false, error: "Undangan sudah kadaluarsa. Minta link baru dari admin." };
  }

  // Cek user belum jadi anggota tenant ini
  const [existing] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.betterAuthUserId, session.user.id), activeUser(schema)))
    .limit(1);

  if (existing) {
    return { success: false, error: "Anda sudah memiliki akses ke dashboard ini." };
  }
  // Hanya akun anggota itu sendiri (link bisa disalin siapa saja). Belum punya akun → klaim
  // dan verifikasi dulu lewat alur keanggotaan, baru bisa menerima.
  const memberUserId = invite.memberId ? await memberAuthId(invite.memberId) : null;
  if (!memberUserId) {
    return { success: false, error: "Klaim dan verifikasi akun anggota Anda dulu, lalu buka link ini lagi." };
  }
  if (memberUserId !== session.user.id) {
    return { success: false, error: "Undangan ini untuk akun anggota lain. Login dengan akun anggota yang diundang." };
  }
  // Bisa saja sudah dikeluarkan sejak undangan dibuat
  if (!(await isOfficerEligible(tenant, invite.memberId!))) {
    return { success: false, error: OFFICER_NOT_ELIGIBLE_MESSAGE };
  }

  // Buat user di tenant
  const createdId = await grantUser(tenantDb, schema, {
    betterAuthUserId: session.user.id,
    role:             invite.role,
    customRoleId:     invite.customRoleId ?? null,
    memberId:         invite.memberId ?? null,
  });
  if (!createdId) return { success: false, error: "Anda sudah memiliki akses ke dashboard ini." };
  if (invite.memberId) {
    await tenantDb.update(schema.officers).set({ userId: createdId })
      .where(and(eq(schema.officers.memberId, invite.memberId), isNull(schema.officers.userId)));
  }

  // Tandai invite sudah diterima
  await tenantDb
    .update(schema.tenantInvites)
    .set({ acceptedAt: new Date() })
    .where(eq(schema.tenantInvites.id, invite.id));

  return { success: true, slug };
}

async function memberAuthId(memberId: string): Promise<string | null> {
  const [m] = await db.select({ id: members.betterAuthUserId }).from(members).where(eq(members.id, memberId)).limit(1);
  return m?.id ?? null;
}
