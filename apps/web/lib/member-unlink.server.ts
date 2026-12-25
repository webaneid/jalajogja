import "server-only";

// Lepas akun login dari data anggota (pemulihan salah klaim) — docs/arsitektur-login-google.md § 9.
import { and, eq } from "drizzle-orm";
import {
  db, members, contacts, profiles, tenantMemberships, user, account, session,
  accountActivationCodes, memberAccountUnlinks, memberChangeRequests, tenants,
} from "@jalajogja/db";
import { createdByImport, holdsStaffRole, isStaffAccount } from "@/lib/member-access.server";
import { bumpEditVersion } from "@/lib/member-lock.server";
import { sendPlatformMail } from "@/lib/mail";

/**
 * Admin tenant hanya boleh melepas akun hasil Daftar dengan Google yang belum punya password (kasus salah
 * klaim), milik anggota yang memang anggotanya, bukan pengurus/produsen, dan bukan akunnya sendiri.
 */
export async function canTenantUnlink(tenantId: string, memberId: string, actorUserId: string): Promise<boolean> {
  const [member] = await db
    .select({ authUserId: members.betterAuthUserId, cabang: members.primaryCabangRefId })
    .from(members).where(eq(members.id, memberId)).limit(1);
  if (!member?.authUserId || member.authUserId === actorUserId) return false;

  // Akun berpassword tidak pernah bisa dilepas tenant: itu yang mencegah admin mengambil alih akun yang sah
  const logins = await db.select({ provider: account.providerId }).from(account).where(eq(account.userId, member.authUserId));
  if (!logins.some((l) => l.provider === "google") || logins.some((l) => l.provider === "credential")) return false;

  const memberships = await db.select({ tenantId: tenantMemberships.tenantId, via: tenantMemberships.registeredVia })
    .from(tenantMemberships).where(eq(tenantMemberships.memberId, memberId));
  const here = memberships.find((m) => m.tenantId === tenantId);
  if (!here) return false;
  // auto_cabang di tempat lain = cabang anggota adalah organisasi lain
  if (!memberships.every((m) => m.tenantId === tenantId || (m.via?.startsWith("auto_") && m.via !== "auto_cabang"))) return false;

  if (here.via === "auto_cabang") {
    const [tenant] = await db.select({ cabang: tenants.refCabangId }).from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    if (!tenant?.cabang || tenant.cabang !== member.cabang) return false;
  } else if (here.via !== "self" && here.via !== "admin" && !(await createdByImport(tenantId, memberId))) {
    return false;
  }

  return !(await isStaffAccount(member.authUserId)) && !(await holdsStaffRole(memberId));
}

export type UnlinkResult = { ok: true; accountDeleted: boolean } | { ok: false; error: string };

/** PEMANGGIL wajib sudah memeriksa izin (platform, atau canTenantUnlink). */
export async function unlinkMemberAccount(p: {
  memberId: string; reason: string; clearPhones: boolean;
  actorType: "platform" | "tenant"; actorId: string; tenantId?: string;
  newEmail?: string; // email pemilik yang benar: ia bisa langsung Daftar dengan Google
}): Promise<UnlinkResult> {
  const reason = p.reason.trim().slice(0, 500);
  if (reason.length < 5) return { ok: false, error: "Tulis alasannya (minimal 5 huruf)." };
  const newEmail = p.newEmail?.trim().toLowerCase() || null;
  // Email pengganti menentukan siapa yang bisa mengklaim data ini → dicatat
  if (newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail))
    return { ok: false, error: "Email pengganti tidak sah." };

  const [member] = await db
    .select({ userId: members.betterAuthUserId, contactId: members.contactId, loginEmail: user.email })
    .from(members).innerJoin(user, eq(user.id, members.betterAuthUserId))
    .where(eq(members.id, p.memberId)).limit(1);
  if (!member?.userId) return { ok: false, error: "Anggota ini tidak punya akun." };
  const userId = member.userId;

  let accountDeleted = false;
  const done = await db.transaction(async (tx) => {
    // Dikunci dulu: pemilik tidak bisa memasang password, dan akun tidak bisa dapat tugas, di tengah pelepasan
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    if (p.actorType === "tenant") {
      const [password] = await tx.select({ id: account.id }).from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, "credential"))).limit(1);
      if (password) return false;
    }
    // Sekali jalan: hanya berlaku bila anggota masih tertaut ke akun yang sama
    const [row] = await tx.update(members).set({ betterAuthUserId: null, updatedAt: new Date() })
      .where(and(eq(members.id, p.memberId), eq(members.betterAuthUserId, userId)))
      .returning({ id: members.id });
    if (!row) return false;

    const [profile] = await tx.select({ id: profiles.id }).from(profiles).where(eq(profiles.betterAuthUserId, userId)).limit(1);
    accountDeleted = !profile && !(await isStaffAccount(userId));

    const [contact] = member.contactId
      ? await tx.select().from(contacts).where(eq(contacts.id, member.contactId))
      : [];
    if (contact) {
      const sameEmail = contact.email?.trim().toLowerCase() === member.loginEmail.toLowerCase();
      if (sameEmail || p.clearPhones || newEmail)
        await tx.update(contacts).set({
          ...(newEmail ? { email: newEmail } : sameEmail ? { email: null } : {}),
          ...(p.clearPhones ? { phone: null, whatsapp: null } : {}),
          updatedAt: new Date(),
        }).where(eq(contacts.id, contact.id));
    }

    await tx.update(memberChangeRequests).set({ status: "cancelled", decidedAt: new Date() })
      .where(and(eq(memberChangeRequests.memberId, p.memberId), eq(memberChangeRequests.status, "pending")));
    if (newEmail && !contact) {
      const [c] = await tx.insert(contacts).values({ email: newEmail }).returning({ id: contacts.id });
      await tx.update(members).set({ contactId: c!.id }).where(eq(members.id, p.memberId));
    }
    await tx.delete(accountActivationCodes).where(eq(accountActivationCodes.memberId, p.memberId));
    await tx.delete(session).where(eq(session.userId, userId));
    await tx.delete(account).where(and(eq(account.userId, userId), eq(account.providerId, "google")));
    if (accountDeleted) await tx.delete(user).where(eq(user.id, userId));

    await tx.insert(memberAccountUnlinks).values({
      memberId: p.memberId, oldUserId: userId, oldEmail: member.loginEmail, newEmail,
      oldPhone: contact?.phone ?? null, oldWhatsapp: contact?.whatsapp ?? null,
      accountDeleted, actorType: p.actorType, actorId: p.actorId, tenantId: p.tenantId ?? null, reason,
    });
    return true;
  });
  if (!done) return { ok: false, error: "Akun anggota sudah berubah. Muat ulang halaman." };

  await bumpEditVersion(p.memberId, "", true);
  await sendPlatformMail({
    to: member.loginEmail,
    subject: "Sambungan akun anggota dilepas",
    html: `<p>Sambungan akun Anda dengan data keanggotaan IKPM telah dilepas oleh ${p.actorType === "platform" ? "admin Jalakarta" : "pengurus organisasi"}.</p>
      <p>Bila menurut Anda ini keliru, hubungi pengurus organisasi Anda.</p>`,
  }).catch((e) => console.error("[unlink] email pemberitahuan gagal:", e));
  return { ok: true, accountDeleted };
}
