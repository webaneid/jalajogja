import "server-only";

// Daftar dengan Google — docs/arsitektur-login-google.md § 2.1.
// PEMANGGIL wajib memberi GoogleProfile dari verifyGoogleToken(); tidak ada data identitas dari client.
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, user, account, members, contacts, profiles, tenants } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { joinTenantOnRegister } from "@/lib/register-join.server";
import { holdsStaffRole } from "@/lib/member-access.server";
import { bumpEditVersion } from "@/lib/member-lock.server";
import type { GoogleProfile } from "@/lib/google-token.server";

export type RegisterPath = "member" | "public";

async function hasAccount(g: GoogleProfile) {
  const [linked] = await db.select({ id: account.id }).from(account)
    .where(and(eq(account.providerId, "google"), eq(account.accountId, g.sub))).limit(1);
  if (linked) return true;
  const [found] = await db.select({ id: user.id }).from(user).where(eq(user.email, g.email)).limit(1);
  return !!found;
}

/** Anggota ber-email sama. `claim` hanya bila tepat satu, belum berakun, dan emailnya dijamin Google. */
async function findMemberByEmail(g: GoogleProfile) {
  const rows = await db
    .select({ id: members.id, name: members.name, graduationYear: members.graduationYear,
              contactId: members.contactId, authUserId: members.betterAuthUserId,
              phone: contacts.phone, whatsapp: contacts.whatsapp })
    .from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(sql`lower(${contacts.email})`, g.email))
    .limit(5);
  const taken = rows.some((r) => r.authUserId);
  const only = !taken && g.emailAuthoritative && rows.length === 1 ? rows[0]! : null;
  const protectedRow = !!only && await holdsStaffRole(only.id);
  return {
    taken,
    protected: protectedRow,
    claim: only && !protectedRow ? { ...only, hasPhone: !!(only.phone || only.whatsapp) } : null,
  };
}

export async function checkGoogleRegister(g: GoogleProfile, path: RegisterPath) {
  if (await hasAccount(g)) return { status: "has_account" as const };
  const found = path === "member" ? await findMemberByEmail(g) : null;
  if (found?.taken) return { status: "member_has_account" as const };
  if (found?.protected) return { status: "member_protected" as const };
  return {
    status: "new" as const,
    name:   g.name,
    email:  g.email,
    claim:  found?.claim
      ? { name: found.claim.name, graduationYear: found.claim.graduationYear, hasPhone: found.claim.hasPhone }
      : null,
  };
}

/**
 * Nomor belum diverifikasi dan dipakai login OTP & reset: tolak bila sudah tercatat pada akun umum
 * atau anggota mana pun (berakun atau belum), kecuali anggota yang sedang diklaim.
 */
async function phoneTaken(phone: string, exceptMemberId?: string) {
  // Data lama bisa masih berformat 08xxx
  const forms = phone.startsWith("+62") ? [phone, "0" + phone.slice(3)] : [phone];
  const [profile] = await db.select({ id: profiles.id }).from(profiles)
    .where(or(inArray(profiles.phone, forms), inArray(profiles.whatsapp, forms))).limit(1);
  if (profile) return true;
  const [member] = await db.select({ id: members.id }).from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(and(
      or(inArray(contacts.phone, forms), inArray(contacts.whatsapp, forms)),
      exceptMemberId ? ne(members.id, exceptMemberId) : undefined,
    ))
    .limit(1);
  return !!member;
}

export type RegisterInput = {
  path: RegisterPath; slug: string; claim: boolean;
  name: string; whatsapp: string; stambuk: string; agreed: boolean;
};
export type RegisterError =
  | "has_account" | "member_has_account" | "claim_gone" | "member_protected" | "consent" | "name" | "phone" | "phone_taken" | "email_taken" | "tenant";

export async function createGoogleAccount(g: GoogleProfile, input: RegisterInput): Promise<RegisterError | null> {
  if (!input.agreed) return "consent";
  if (await hasAccount(g)) return "has_account";

  const [tenant] = await db
    .select({ id: tenants.id, type: tenants.tenantType, refCabangId: tenants.refCabangId })
    .from(tenants).where(and(eq(tenants.slug, input.slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) return "tenant";

  const found = input.path === "member" ? await findMemberByEmail(g) : null;
  if (found?.taken) return "member_has_account";
  if (found?.protected) return "member_protected";
  const claim = input.claim ? found?.claim ?? null : null;
  if (input.claim && !claim) return "claim_gone";

  const name = claim?.name ?? input.name.trim().slice(0, 150);
  if (!name) return "name";
  // Data lama yang sudah bernomor dipertahankan: nomor isian belum diverifikasi, tidak boleh menimpanya
  const phone = claim?.hasPhone ? "" : normalizePhone(input.whatsapp) ?? "";
  if (!claim?.hasPhone) {
    if (!/^\+\d{9,15}$/.test(phone)) return "phone";
    if (await phoneTaken(phone, claim?.id)) return "phone_taken";
  }
  if (input.path === "public") {
    const [dup] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.email, g.email)).limit(1);
    if (dup) return "email_taken";
  }

  const context = await auth.$context;
  const created = await context.internalAdapter.createOAuthUser(
    { name, email: g.email, emailVerified: g.emailAuthoritative },
    { providerId: "google", accountId: g.sub },
  ).catch(async (err) => {
    // Adapter tidak bertransaksi: buang user yang terlanjur dibuat tanpa akun
    await db.delete(user).where(and(eq(user.email, g.email),
      sql`not exists (select 1 from ${account} where ${account.userId} = ${user.id})`));
    throw err;
  });
  const authUserId = created.user.id;

  try {
    if (input.path === "public") {
      await db.insert(profiles).values({
        name, email: g.email, phone, whatsapp: phone,
        betterAuthUserId: authUserId, registeredAtTenant: tenant.id,
      });
      return null;
    }

    const cabang = tenant.refCabangId ? { primaryCabangRefId: tenant.refCabangId } : {};
    const claimedId = await db.transaction(async (tx) => {
      if (claim) {
        // Sekali jalan: dua permintaan bersamaan tidak bisa mengklaim baris yang sama
        const [row] = await tx.update(members)
          .set({ betterAuthUserId: authUserId, ...cabang, updatedAt: new Date() })
          .where(and(eq(members.id, claim.id), isNull(members.betterAuthUserId)))
          .returning({ id: members.id });
        if (!row) throw new Error("claim_gone");
        if (phone) await tx.update(contacts).set({ whatsapp: phone, updatedAt: new Date() }).where(eq(contacts.id, claim.contactId!));
        await joinTenantOnRegister(row.id, tenant.id, tenant.type, tx);
        return row.id;
      }
      const [contact] = await tx.insert(contacts).values({ email: g.email, phone, whatsapp: phone }).returning({ id: contacts.id });
      const [row] = await tx.insert(members).values({
        name, stambukNumber: input.stambuk.trim().slice(0, 30) || null,
        contactId: contact!.id, betterAuthUserId: authUserId, ...cabang,
      }).returning({ id: members.id });
      await joinTenantOnRegister(row!.id, tenant.id, tenant.type, tx);
      return null;
    });
    // Form admin yang sedang terbuka tidak boleh menimpa balik
    if (claimedId) await bumpEditVersion(claimedId, "", true);
    return null;
  } catch (err) {
    // Jangan tinggalkan akun login tanpa data (akun-error)
    await db.delete(user).where(eq(user.id, authUserId));
    if (err instanceof Error && err.message === "claim_gone") return "claim_gone";
    throw err;
  }
}
