import "server-only";

// Staf non-anggota (ADR-0010). PEMANGGIL wajib sudah memeriksa izin, kecuali acceptStaffInvite
// (dibuktikan oleh token yang hanya dikirim ke email staf).
import { REVOKED_ROLE } from "@/lib/tenant-user";
import { currentOfficer } from "@/lib/officer-term.server";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { createTenantDb, db, members, contacts, tenantMemberships, tenants, user as authUser } from "@jalajogja/db";
import { holdsStaffRole } from "@/lib/member-access.server";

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

/** Data anggota cabang ini untuk dijadikan staf. Email: kontak di data anggota, atau email login bila kosong. */
export async function staffFromMember(tenantId: string, memberId: string) {
  const [row] = await db.select({
    name: members.name, authUserId: members.betterAuthUserId, loginEmail: authUser.email, contactEmail: contacts.email,
    phone: contacts.phone, whatsapp: contacts.whatsapp,
  }).from(members)
    .innerJoin(tenantMemberships, and(eq(tenantMemberships.memberId, members.id), eq(tenantMemberships.tenantId, tenantId)))
    .leftJoin(authUser, eq(authUser.id, members.betterAuthUserId))
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(eq(members.id, memberId)).limit(1);
  if (!row) return null;
  return {
    name: row.name, authUserId: row.authUserId, phone: row.whatsapp || row.phone,
    email: (row.contactEmail || row.loginEmail || "").trim().toLowerCase(),
  };
}

type InviteAccount =
  | { blocked: string }
  | { blocked: null; userId: string | null; linkMemberId: string | null };

/**
 * Satu orang satu akun. `userId` terisi = harus login dengan akun itu. `linkMemberId` = akun disambungkan ke data
 * anggota tersebut. Email dicari di SELURUH anggota IKPM; hasilnya tidak pernah diperlihatkan ke pengundang.
 */
async function inviteAccount(email: string, memberId: string | null): Promise<InviteAccount> {
  const lower = email.toLowerCase();
  const found = await db.select({ id: members.id, userId: members.betterAuthUserId }).from(members)
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(memberId ? eq(members.id, memberId) : sql`lower(${contacts.email}) = ${lower}`)
    .limit(2);
  const [account] = await db.select({ id: authUser.id }).from(authUser)
    .where(sql`lower(${authUser.email}) = ${lower}`).limit(1);

  // Email bersama (mis. satu keluarga) juga ditolak bila anggotanya dipilih langsung dan belum punya akun
  const shared = memberId && !found[0]?.userId
    ? await db.select({ id: members.id }).from(members).innerJoin(contacts, eq(contacts.id, members.contactId))
        .where(sql`lower(${contacts.email}) = ${lower}`).limit(2)
    : [];
  if (found.length > 1 || shared.length > 1) return { blocked: "Email ini dipakai lebih dari satu anggota. Minta pengurus memakai email lain." };
  const person = found[0];
  if (person?.userId) return { blocked: null, userId: person.userId, linkMemberId: null };
  if (!person) return { blocked: null, userId: account?.id ?? null, linkMemberId: null };

  // Anggota belum punya akun. Akun yang sudah ada dan tersambung ke anggota LAIN tidak disambungkan ulang.
  if (account) {
    const [other] = await db.select({ id: members.id }).from(members).where(eq(members.betterAuthUserId, account.id)).limit(1);
    if (other) return memberId
      ? { blocked: "Email ini dipakai akun anggota lain. Minta pengurus memperbaiki email di data anggota." }
      : { blocked: null, userId: account.id, linkMemberId: null };
  }
  if (await holdsStaffRole(person.id))
    return { blocked: "Email ini milik anggota yang sudah menjadi pengurus. Klaim dulu akun anggota Anda, lalu minta undangan dikirim ulang." };
  // Staf pilihan: email anggota sudah diganti sejak diundang → jangan sambungkan ke orang yang salah
  if (memberId) {
    const current = await db.select({ email: contacts.email }).from(members)
      .leftJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, memberId)).limit(1);
    if (current[0]?.email?.trim().toLowerCase() !== lower)
      return { blocked: "Email anggota sudah berubah. Minta pengurus menambahkan ulang." };
  }
  return { blocked: null, userId: account?.id ?? null, linkMemberId: person.id };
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
 * Buat / perbarui akun dashboard staf. Owner dan pengurus periode aktif tidak disentuh. Pencabutan TIDAK di sini:
 * akses staf dihitung dari baris staf (lib/dashboard-access.server.ts).
 */
export async function syncStaffAccess(
  slug: string, authUserId: string, role: StaffRole, customRoleId: string | null, memberId: string | null = null,
) {
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const [existing] = await tdb.select().from(schema.users).where(eq(schema.users.betterAuthUserId, authUserId)).limit(1);
  if (existing?.role === "owner") return;
  if (memberId) {
    const [linked] = await db.select({ authUserId: members.betterAuthUserId }).from(members).where(eq(members.id, memberId)).limit(1);
    if (linked?.authUserId !== authUserId) return; // jangan pernah memberi identitas anggota ke akun lain
  }
  const person = memberId ?? existing?.memberId ?? null;
  if (person) {
    const [officer] = await tdb.select({ id: schema.officers.id }).from(schema.officers)
      .where(and(eq(schema.officers.memberId, person), isNotNull(schema.officers.accessRole), currentOfficer(tenantDb))).limit(1);
    if (officer) return;
  }
  const values = { role, customRoleId: role === "custom" ? customRoleId : null, memberId: person };
  if (existing) await tdb.update(schema.users).set({ ...values, updatedAt: new Date() }).where(eq(schema.users.id, existing.id));
  else await tdb.insert(schema.users).values({ betterAuthUserId: authUserId, ...values });
}

/** Halaman Pengguna mengubah/mencabut akses → baris staf ikut, supaya aktivasi berikutnya tidak menghidupkannya lagi. */
export async function mirrorStaffRole(
  slug: string, authUserId: string, role: StaffRole | null, customRoleId: string | null, memberId: string | null = null,
) {
  const { db: tdb, schema } = createTenantDb(slug);
  const terms = tdb.select({ id: schema.officerTerms.id }).from(schema.officerTerms)
    .where(role ? eq(schema.officerTerms.status, "active") : ne(schema.officerTerms.status, "closed"));
  await tdb.update(schema.officerStaff)
    .set(role
      ? { accessRole: role, customRoleId: role === "custom" ? customRoleId : null, updatedAt: new Date() }
      : { isActive: false, inviteToken: null, updatedAt: new Date() })
    .where(and(
      // Saat dicabut, baris yang belum tersambung akun dicocokkan lewat anggota supaya aktivasi tidak menghidupkannya
      or(eq(schema.officerStaff.authUserId, authUserId), !role && memberId ? eq(schema.officerStaff.memberId, memberId) : undefined),
      inArray(schema.officerStaff.termId, terms),
    ));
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
    // Staf dari anggota: akun tersimpan hanya dipakai bila masih akun anggota itu. Akun yang baru muncul belakangan
    // tidak otomatis diberi akses — harus lewat undangan ke email.
    if (authUserId && s.memberId) {
      const [person] = await db.select({ authUserId: members.betterAuthUserId }).from(members).where(eq(members.id, s.memberId)).limit(1);
      if (person?.authUserId !== authUserId) {
        authUserId = null;
        await tdb.update(schema.officerStaff).set({ authUserId: null }).where(eq(schema.officerStaff.id, s.id));
      }
    }
    if (!authUserId && !s.memberId) {
      // Mungkin sudah menerima undangan periode lain setelah baris ini dibuat
      const [known] = await tdb.select({ authUserId: schema.officerStaff.authUserId }).from(schema.officerStaff)
        .where(and(eq(schema.officerStaff.email, s.email), isNotNull(schema.officerStaff.authUserId))).limit(1);
      authUserId = known?.authUserId ?? null;
      if (authUserId) await tdb.update(schema.officerStaff).set({ authUserId }).where(eq(schema.officerStaff.id, s.id));
    }
    if (authUserId && authUserId === actor?.authUserId) continue;
    if (authUserId) await syncStaffAccess(slug, authUserId, s.accessRole, s.customRoleId, s.memberId);
    else await sendStaffInvite(slug, s.id);
  }
}

export type StaffInvite = {
  staffId: string; name: string; email: string; position: string; orgName: string; hasAccount: boolean;
  requiredUserId: string | null; linkMemberId: string | null; blocked: string | null;
};

/** Undangan yang masih berlaku: staf aktif, periode Aktif, belum diterima, belum kedaluwarsa. */
export async function findStaffInvite(slug: string, token: string): Promise<StaffInvite | null> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const [tenant] = await db.select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive }).from(tenants)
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
  if (s.memberId) {
    const [still] = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
      .where(and(eq(tenantMemberships.tenantId, tenant.id), eq(tenantMemberships.memberId, s.memberId))).limit(1);
    if (!still) return null;
  }
  const account = await inviteAccount(s.email, s.memberId);
  return {
    staffId: s.id, name: s.name, email: s.email, position: s.position, orgName: tenant.name,
    blocked: account.blocked,
    requiredUserId: account.blocked === null ? account.userId : null,
    linkMemberId: account.blocked === null ? account.linkMemberId : null,
    hasAccount: account.blocked === null && !!account.userId,
  };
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

  if (invite.blocked) return { success: false, error: invite.blocked };
  let authUserId: string;
  let newAccount = false;
  if (invite.hasAccount) {
    if (!p.sessionUserId || p.sessionUserId !== invite.requiredUserId)
      return { success: false, error: `Login dulu dengan akun Anda yang terdaftar (${invite.email} atau akun anggota Anda), lalu buka tautan ini lagi.` };
    authUserId = p.sessionUserId;
  } else {
    authUserId = await p.createAccount(invite.email, invite.name);
    newAccount = true;
    await db.update(authUser).set({ emailVerified: true }).where(eq(authUser.id, authUserId));
  }

  const tenantDb = createTenantDb(p.slug);
  const { db: tdb, schema } = tenantDb;
  // Owner dan pengurus yang sedang menjabat tidak diturunkan menjadi staf
  const [existing] = await tdb.select({ role: schema.users.role, memberId: schema.users.memberId }).from(schema.users)
    .where(eq(schema.users.betterAuthUserId, authUserId)).limit(1);
  const officer = existing?.memberId ? await tdb.select({ id: schema.officers.id }).from(schema.officers)
    .where(and(eq(schema.officers.memberId, existing.memberId), currentOfficer(tenantDb))).limit(1) : [];
  if (existing && existing.role !== REVOKED_ROLE && (existing.role === "owner" || officer.length)) return { success: false, error: "Akun ini sudah punya akses ke dashboard ini." };

  const [claimed] = await tdb.update(schema.officerStaff)
    .set({ authUserId, inviteToken: null, inviteExpiresAt: null, updatedAt: new Date() })
    .where(and(eq(schema.officerStaff.id, invite.staffId), eq(schema.officerStaff.inviteToken, p.token)))
    .returning();
  if (!claimed) return { success: false, error: "Undangan sudah digunakan." };
  if (invite.linkMemberId) {
    const linked = await db.update(members).set({ betterAuthUserId: authUserId })
      .where(and(eq(members.id, invite.linkMemberId), isNull(members.betterAuthUserId))).returning({ id: members.id });
    if (!linked.length) return { success: false, error: "Data anggota sudah tersambung ke akun lain. Minta pengurus memeriksanya." };
  }
  await syncStaffAccess(p.slug, authUserId, claimed.accessRole, claimed.customRoleId, claimed.memberId);
  return { success: true, newAccount };
}
