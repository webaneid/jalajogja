import "server-only";

// Staf non-anggota (ADR-0010). PEMANGGIL wajib sudah memeriksa izin, kecuali acceptStaffInvite
// (dibuktikan oleh token yang hanya dikirim ke email staf).
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { createTenantDb, db, members, contacts, tenantMemberships, tenants, user as authUser } from "@jalajogja/db";

type StaffRole = "ketua" | "sekretaris" | "bendahara" | "custom";
const INVITE_DAYS = 7;

/** Email milik anggota cabang ini (email login atau kontak) → harus lewat jalur Pengurus, bukan Staf. */
export async function isMemberEmail(tenantId: string, email: string): Promise<boolean> {
  const rows = await db.select({ id: members.id }).from(members)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), eq(tenantMemberships.tenantId, tenantId)))
    .leftJoin(authUser, eq(authUser.id, members.betterAuthUserId))
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(or(sql`lower(${authUser.email}) = ${email.toLowerCase()}`, sql`lower(${contacts.email}) = ${email.toLowerCase()}`))
    .limit(1);
  return rows.length > 0;
}

/** Buat token baru dan kirim ke email staf. Tautan TIDAK dikembalikan ke pemanggil. */
export async function sendStaffInvite(slug: string, staffId: string): Promise<boolean> {
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const token = randomUUID();
  const [staff] = await tdb.update(schema.officerStaff)
    .set({ inviteToken: token, inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000), updatedAt: new Date() })
    .where(and(eq(schema.officerStaff.id, staffId), eq(schema.officerStaff.isActive, true), isNull(schema.officerStaff.authUserId)))
    .returning();
  if (!staff) return false;

  // HANYA email platform dan alamat platform: SMTP/domain tenant dikendalikan admin, sedangkan token ini membuktikan
  // kepemilikan email (admin tidak boleh bisa membacanya).
  try {
    const { resolveOrgName } = await import("@/lib/wa-notify");
    const { sendPlatformMail } = await import("@/lib/mail");
    const url = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://jalakarta.com"}/${slug}/invite/staf?token=${token}`;
    const orgName = await resolveOrgName(tenantDb, slug);
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const sent = await sendPlatformMail({
      to: staff.email,
      fromName: orgName,
      subject: `Undangan mengelola ${orgName}`,
      html: `<p>Assalamu'alaikum ${esc(staff.name)},</p>
        <p>Anda diundang ikut mengelola <strong>${esc(orgName)}</strong> sebagai ${esc(staff.position)}.</p>
        <p><a href="${esc(url)}">Terima undangan</a></p>
        <p>Tautan berlaku ${INVITE_DAYS} hari dan hanya untuk Anda — jangan diteruskan.</p>`,
    });
    return sent.ok;
  } catch (e) {
    console.error("[sendStaffInvite] gagal:", e instanceof Error ? e.message : "unknown");
    return false;
  }
}

/**
 * Buat / perbarui akun dashboard staf. Pengurus, anggota, dan owner tidak disentuh. Pencabutan TIDAK di sini:
 * akses staf dihitung dari baris staf (lib/dashboard-access.server.ts).
 */
export async function syncStaffAccess(slug: string, authUserId: string, role: StaffRole, customRoleId: string | null) {
  const { db: tdb, schema } = createTenantDb(slug);
  const [existing] = await tdb.select().from(schema.users).where(eq(schema.users.betterAuthUserId, authUserId)).limit(1);
  if (existing && (existing.role === "owner" || existing.memberId)) return;
  const values = { role, customRoleId: role === "custom" ? customRoleId : null };
  if (existing) await tdb.update(schema.users).set({ ...values, updatedAt: new Date() }).where(eq(schema.users.id, existing.id));
  else await tdb.insert(schema.users).values({ betterAuthUserId: authUserId, memberId: null, ...values });
}

/** Halaman Pengguna mengubah/mencabut akses → baris staf ikut, supaya aktivasi berikutnya tidak menghidupkannya lagi. */
export async function mirrorStaffRole(slug: string, authUserId: string, role: StaffRole | null, customRoleId: string | null) {
  const { db: tdb, schema } = createTenantDb(slug);
  const terms = tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms)
    .where(role ? eq(schema.officerTerms.status, "active") : ne(schema.officerTerms.status, "closed"));
  await tdb.update(schema.officerStaff)
    .set(role
      ? { accessRole: role, customRoleId: role === "custom" ? customRoleId : null, updatedAt: new Date() }
      : { isActive: false, inviteToken: null, updatedAt: new Date() })
    .where(and(eq(schema.officerStaff.authUserId, authUserId), inArray(schema.officerStaff.termId, terms)));
}

/** Dipanggil saat periode diaktifkan: yang sudah punya akun diberi akses, sisanya diundang. */
export async function activateStaff(slug: string, termId: string, actorUserId: string): Promise<void> {
  const { db: tdb, schema } = createTenantDb(slug);
  // Yang mengaktifkan tidak pernah mengubah perannya sendiri
  const [actor] = await tdb.select({ authUserId: schema.users.betterAuthUserId }).from(schema.users)
    .where(eq(schema.users.id, actorUserId)).limit(1);
  const rows = await tdb.select().from(schema.officerStaff)
    .where(and(eq(schema.officerStaff.termId, termId), eq(schema.officerStaff.isActive, true)));
  for (const s of rows) {
    let authUserId = s.authUserId;
    if (!authUserId) {
      // Mungkin sudah menerima undangan periode lain setelah baris ini dibuat
      const [known] = await tdb.select({ authUserId: schema.officerStaff.authUserId }).from(schema.officerStaff)
        .where(and(eq(schema.officerStaff.email, s.email), isNotNull(schema.officerStaff.authUserId))).limit(1);
      authUserId = known?.authUserId ?? null;
      if (authUserId) await tdb.update(schema.officerStaff).set({ authUserId }).where(eq(schema.officerStaff.id, s.id));
    }
    if (authUserId && authUserId === actor?.authUserId) continue;
    if (authUserId) await syncStaffAccess(slug, authUserId, s.accessRole, s.customRoleId);
    else await sendStaffInvite(slug, s.id);
  }
}

export type StaffInvite = {
  staffId: string; name: string; email: string; position: string; orgName: string; hasAccount: boolean;
};

/** Undangan yang masih berlaku: staf aktif, periode Aktif, belum diterima, belum kedaluwarsa. */
export async function findStaffInvite(slug: string, token: string): Promise<StaffInvite | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const [tenant] = await db.select({ name: tenants.name, isActive: tenants.isActive }).from(tenants)
    .where(eq(tenants.slug, slug)).limit(1);
  if (!tenant?.isActive) return null;
  const { db: tdb, schema } = createTenantDb(slug);
  const [row] = await tdb.select({ staff: schema.officerStaff, termStatus: schema.officerTerms.status })
    .from(schema.officerStaff)
    .innerJoin(schema.officerTerms, eq(schema.officerTerms.id, schema.officerStaff.termId))
    .where(eq(schema.officerStaff.inviteToken, token)).limit(1);
  const s = row?.staff;
  if (!s || row.termStatus !== "active" || !s.isActive || s.authUserId) return null;
  if (!s.inviteExpiresAt || s.inviteExpiresAt < new Date()) return null;
  const [account] = await db.select({ id: authUser.id }).from(authUser)
    .where(sql`lower(${authUser.email}) = ${s.email.toLowerCase()}`).limit(1);
  return { staffId: s.id, name: s.name, email: s.email, position: s.position, orgName: tenant.name, hasAccount: !!account };
}

/**
 * Terima undangan. Akun sudah ada → sesi harus akun itu. Belum ada → `createAccount` membuatnya
 * (email dianggap terverifikasi: token hanya pernah dikirim ke sana).
 */
export async function acceptStaffInvite(p: {
  slug: string; token: string;
  sessionEmail: string | null; sessionUserId: string | null;
  createAccount: (email: string, name: string) => Promise<string>;
}): Promise<{ success: true; newAccount: boolean } | { success: false; error: string }> {
  const invite = await findStaffInvite(p.slug, p.token);
  if (!invite) return { success: false, error: "Undangan tidak berlaku lagi. Minta pengurus mengirim ulang." };

  let authUserId: string;
  let newAccount = false;
  if (invite.hasAccount) {
    if (!p.sessionUserId || p.sessionEmail?.toLowerCase() !== invite.email.toLowerCase())
      return { success: false, error: `Login dulu dengan akun ${invite.email}, lalu buka tautan ini lagi.` };
    authUserId = p.sessionUserId;
  } else {
    authUserId = await p.createAccount(invite.email, invite.name);
    newAccount = true;
    await db.update(authUser).set({ emailVerified: true }).where(eq(authUser.id, authUserId));
  }

  const { db: tdb, schema } = createTenantDb(p.slug);
  // Akun staf lama (tanpa keanggotaan) boleh diklaim ulang; owner/pengurus tidak
  const [existing] = await tdb.select({ role: schema.users.role, memberId: schema.users.memberId }).from(schema.users)
    .where(eq(schema.users.betterAuthUserId, authUserId)).limit(1);
  if (existing && (existing.role === "owner" || existing.memberId)) return { success: false, error: "Akun ini sudah punya akses ke dashboard ini." };

  const [claimed] = await tdb.update(schema.officerStaff)
    .set({ authUserId, inviteToken: null, inviteExpiresAt: null, updatedAt: new Date() })
    .where(and(eq(schema.officerStaff.id, invite.staffId), eq(schema.officerStaff.inviteToken, p.token)))
    .returning();
  if (!claimed) return { success: false, error: "Undangan sudah digunakan." };
  await syncStaffAccess(p.slug, authUserId, claimed.accessRole, claimed.customRoleId);
  return { success: true, newAccount };
}
