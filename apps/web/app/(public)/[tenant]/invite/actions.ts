"use server";

import { isAssignableRole, INVALID_ROLE_MESSAGE } from "@/lib/permissions";
import { mayAttachLogin, LOGIN_CREATE_DENIED_MESSAGE } from "@/lib/member-access.server";
import { eq, and, isNull } from "drizzle-orm";
import { createTenantDb, db, tenants, members, user as authUser } from "@jalajogja/db";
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
    .select({ id: tenants.id, isActive: tenants.isActive })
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
  if (!isAssignableRole(invite.role)) return { success: false, error: INVALID_ROLE_MESSAGE };
  if (new Date(invite.expiresAt) < new Date()) {
    return { success: false, error: "Undangan sudah kadaluarsa. Minta link baru dari admin." };
  }

  // Cek user belum jadi anggota tenant ini
  const [existing] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.betterAuthUserId, session.user.id))
    .limit(1);

  if (existing) {
    return { success: false, error: "Anda sudah memiliki akses ke dashboard ini." };
  }
  // Anggota yang sudah punya akun: hanya akun itu yang boleh menerima (link bisa disalin siapa saja)
  const memberUserId = invite.memberId ? await memberAuthId(invite.memberId) : null;
  if (memberUserId && memberUserId !== session.user.id) {
    return { success: false, error: "Undangan ini untuk akun anggota lain. Login dengan akun anggota yang diundang." };
  }
  if (invite.memberId && !(await mayAttachLogin(tenant.id, invite.memberId, session.user.id))) {
    return { success: false, error: LOGIN_CREATE_DENIED_MESSAGE };
  }

  // Set better_auth_user_id di public.members jika invite ini untuk anggota IKPM
  if (invite.memberId) {
    await db
      .update(members)
      .set({ betterAuthUserId: session.user.id })
      .where(and(eq(members.id, invite.memberId), isNull(members.betterAuthUserId)));
  }

  // Buat user di tenant
  const [created] = await tenantDb.insert(schema.users).values({
    betterAuthUserId: session.user.id,
    role:             invite.role,
    customRoleId:     invite.customRoleId ?? null,
    memberId:         invite.memberId ?? null,
  }).returning({ id: schema.users.id });
  if (invite.memberId) {
    await tenantDb.update(schema.officers).set({ userId: created.id })
      .where(and(eq(schema.officers.memberId, invite.memberId), isNull(schema.officers.userId)));
  }

  // Tandai invite sudah diterima
  await tenantDb
    .update(schema.tenantInvites)
    .set({ acceptedAt: new Date() })
    .where(eq(schema.tenantInvites.id, invite.id));

  return { success: true, slug };
}

/**
 * Daftar akun baru lalu terima undangan.
 * Dipanggil jika user belum punya akun sama sekali.
 */
export async function registerAndAcceptAction(
  slug: string,
  token: string,
  name: string,
  email: string,
  password: string
): Promise<AcceptResult> {
  // Validasi token dulu sebelum buat akun
  const [tenant] = await db
    .select({ id: tenants.id, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);

  if (!tenant || !tenant.isActive) return { success: false, error: "Organisasi tidak ditemukan." };

  const { db: tenantDb, schema } = createTenantDb(slug);

  const [invite] = await tenantDb
    .select()
    .from(schema.tenantInvites)
    .where(eq(schema.tenantInvites.token, token))
    .limit(1);

  if (!invite) return { success: false, error: "Link undangan tidak valid." };
  if (invite.acceptedAt) return { success: false, error: "Undangan ini sudah digunakan." };
  if (!isAssignableRole(invite.role)) return { success: false, error: INVALID_ROLE_MESSAGE };
  if (new Date(invite.expiresAt) < new Date()) {
    return { success: false, error: "Undangan sudah kadaluarsa." };
  }

  if (invite.memberId && (await memberAuthId(invite.memberId))) {
    return { success: false, error: "Anggota ini sudah punya akun. Silakan login terlebih dahulu." };
  }
  if (invite.memberId && !(await mayAttachLogin(tenant.id, invite.memberId, ""))) {
    return { success: false, error: LOGIN_CREATE_DENIED_MESSAGE };
  }

  // Cek email sudah terdaftar
  const [existingAuth] = await db
    .select({ id: authUser.id })
    .from(authUser)
    .where(eq(authUser.email, email.toLowerCase().trim()))
    .limit(1);

  if (existingAuth) {
    return { success: false, error: "Email sudah terdaftar. Silakan login terlebih dahulu." };
  }

  // Buat akun via Better Auth API (hash password di server)
  // Panggil /api/auth/sign-up/email dari dalam server action
  const { auth } = await import("@/lib/auth");
  const signUpResult = await auth.api.signUpEmail({
    body: { name: name.trim(), email: email.toLowerCase().trim(), password },
  });

  if (!signUpResult || !signUpResult.user) {
    return { success: false, error: "Gagal membuat akun. Coba lagi." };
  }

  const userId = signUpResult.user.id;

  // Cek user belum jadi member tenant
  const [existingTenantUser] = await tenantDb
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.betterAuthUserId, userId))
    .limit(1);

  if (!existingTenantUser) {
    // Set better_auth_user_id di public.members jika invite untuk anggota IKPM
    if (invite.memberId) {
      await db
        .update(members)
        .set({ betterAuthUserId: userId })
        .where(and(eq(members.id, invite.memberId), isNull(members.betterAuthUserId)));
    }

    const [created] = await tenantDb.insert(schema.users).values({
      betterAuthUserId: userId,
      role:             invite.role,
      customRoleId:     invite.customRoleId ?? null,
      memberId:         invite.memberId ?? null,
    }).returning({ id: schema.users.id });
    if (invite.memberId) {
      await tenantDb.update(schema.officers).set({ userId: created.id })
        .where(and(eq(schema.officers.memberId, invite.memberId), isNull(schema.officers.userId)));
    }
  }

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
