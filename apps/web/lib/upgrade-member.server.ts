import "server-only";

// Akun publik upgrade menjadi anggota IKPM — docs/rencana-akun-naik-anggota.md.
// Sama seperti daftar anggota biasa; bedanya login sudah ada dan riwayat akun publik ikut pindah.
// PEMANGGIL wajib memberi userId dari SESI.
import { and, eq, gt, isNull, like, or, sql } from "drizzle-orm";
import { db, user, account, members, contacts, profiles, tenants, addressBook, verification, createTenantDb } from "@jalajogja/db";
import { phoneTaken } from "@/lib/find-user-by-phone";
import { joinTenantOnRegister } from "@/lib/register-join.server";
import { holdsStaffRole } from "@/lib/member-access.server";
import { bumpEditVersion } from "@/lib/member-lock.server";
import { maskName } from "@/lib/mask-name";

type Profile = typeof profiles.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function getUpgradableProfile(userId: string): Promise<Profile | null> {
  const [member] = await db.select({ id: members.id }).from(members).where(eq(members.betterAuthUserId, userId)).limit(1);
  if (member) return null;
  const [p] = await db.select().from(profiles)
    .where(and(eq(profiles.betterAuthUserId, userId), isNull(profiles.deletedAt))).limit(1);
  return p ?? null;
}

/**
 * Email akun yang kepemilikannya dibuktikan Google. Hanya Gmail: `emailVerified` bisa bernilai benar untuk alamat lain
 * yang sudah tidak dikuasai orangnya, dan status Workspace (`hd`) tidak tersimpan — yang lain lewat OTP.
 */
async function googleProvenEmail(userId: string): Promise<string | null> {
  const [row] = await db.select({ email: user.email, verified: user.emailVerified }).from(user)
    .innerJoin(account, and(eq(account.userId, user.id), eq(account.providerId, "google")))
    .where(eq(user.id, userId)).limit(1);
  const email = row?.email.toLowerCase();
  return row?.verified && email && /@(gmail|googlemail)\.com$/.test(email) ? email : null;
}

/** Data anggota yang bernomor atau ber-email sama dengan akun ini. */
async function sameContactMembers(p: Profile) {
  const nomor = [p.phone, p.whatsapp].filter((v): v is string => !!v)
    .flatMap((v) => v.startsWith("+62") ? [v, "0" + v.slice(3)] : [v]);
  return db.select({ id: members.id, name: members.name, authUserId: members.betterAuthUserId, email: contacts.email })
    .from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId))
    .where(or(
      sql`lower(${contacts.email}) = ${p.email.toLowerCase()}`,
      ...nomor.flatMap((n) => [eq(contacts.phone, n), eq(contacts.whatsapp, n)]),
    ))
    .limit(5);
}

export type UpgradeCandidate =
  | { kind: "none" }
  | { kind: "claim"; memberId: string; maskedName: string; byGoogle: boolean }
  | { kind: "has_account" }
  | { kind: "ambiguous" };

export async function findUpgradeCandidate(p: Profile, userId: string): Promise<UpgradeCandidate> {
  const rows = await sameContactMembers(p);
  if (!rows.length) return { kind: "none" };
  if (rows.some((r) => r.authUserId)) return { kind: "has_account" };
  if (rows.length > 1) return { kind: "ambiguous" };
  const m = rows[0]!;
  const proven = await googleProvenEmail(userId);
  return { kind: "claim", memberId: m.id, maskedName: maskName(m.name), byGoogle: !!proven && m.email?.toLowerCase() === proven };
}

/** Semua riwayat akun publik, di semua tenant, menjadi milik anggota. */
async function moveHistory(tx: Tx, profileId: string, memberId: string) {
  const all = await tx.select({ slug: tenants.slug }).from(tenants);
  for (const { slug } of all) {
    const { schema } = createTenantDb(slug);
    await tx.update(schema.invoices).set({ memberId, profileId: null }).where(eq(schema.invoices.profileId, profileId));
    await tx.update(schema.donations).set({ memberId, profileId: null }).where(eq(schema.donations.profileId, profileId));
    await tx.update(schema.eventRegistrations).set({ memberId, profileId: null }).where(eq(schema.eventRegistrations.profileId, profileId));
    // Tiket belum lunas menyimpan pemiliknya di data peserta; dipakai saat konfirmasi (event-registration-sync)
    const tiket = await tx.select({ id: schema.invoiceItems.id, data: schema.invoiceItems.description }).from(schema.invoiceItems)
      .where(and(eq(schema.invoiceItems.itemType, "ticket"), like(schema.invoiceItems.description, `%"ownerProfileId":"${profileId}"%`)));
    for (const t of tiket) {
      const data = { ...JSON.parse(t.data!) as object, ownerMemberId: memberId, ownerProfileId: null };
      await tx.update(schema.invoiceItems).set({ description: JSON.stringify(data) }).where(eq(schema.invoiceItems.id, t.id));
    }
    // Tabel orders memakai customer_id untuk anggota
    await tx.update(schema.orders).set({ customerId: memberId, profileId: null }).where(eq(schema.orders.profileId, profileId));
  }
  // Buku alamat: hanya boleh satu alamat utama per orang — yang sudah milik anggota dipertahankan
  const [utama] = await tx.select({ id: addressBook.id }).from(addressBook)
    .where(and(eq(addressBook.memberId, memberId), eq(addressBook.isDefault, true))).limit(1);
  await tx.update(addressBook)
    .set({ memberId, profileId: null, ...(utama ? { isDefault: false } : {}) })
    .where(eq(addressBook.profileId, profileId));
}

export type UpgradeInput = {
  slug: string; agreed: boolean; name: string; stambuk: string;
  claimMemberId?: string; claimToken?: string;
};
export type UpgradeResult = { ok: true; memberId: string } | { ok: false; status: number; error: string };

const gagal = (status: number, error: string): UpgradeResult => ({ ok: false, status, error });
class Batal extends Error { constructor(public status: number, message: string) { super(message); } }

export async function upgradeToMember(userId: string, input: UpgradeInput): Promise<UpgradeResult> {
  if (!input.agreed) return gagal(400, "Anda harus menyetujui syarat dan ketentuan.");

  const profile = await getUpgradableProfile(userId);
  if (!profile) return gagal(409, "Akun ini tidak bisa di-upgrade. Muat ulang halaman.");

  const [tenant] = await db.select({ id: tenants.id, type: tenants.tenantType, refCabangId: tenants.refCabangId })
    .from(tenants).where(and(eq(tenants.slug, input.slug), eq(tenants.isActive, true))).limit(1);
  if (!tenant) return gagal(404, "Organisasi tidak ditemukan.");

  const claimId = input.claimMemberId || null;
  let claimContactId: string | null = null;
  let buktiToken: string | null = null;
  const name = input.name.trim().slice(0, 150);

  if (claimId) {
    if (!/^[0-9a-f-]{36}$/i.test(claimId)) return gagal(400, "Data anggota tidak valid.");
    const [m] = await db.select({ authUserId: members.betterAuthUserId, contactId: members.contactId, email: contacts.email })
      .from(members).leftJoin(contacts, eq(contacts.id, members.contactId)).where(eq(members.id, claimId)).limit(1);
    if (!m) return gagal(404, "Data anggota tidak ditemukan.");
    if (m.authUserId) return gagal(409, "Data anggota ini sudah punya akun. Masuk dengan akun tersebut.");
    if (await holdsStaffRole(claimId)) return gagal(403, "Data ini milik pengurus. Hubungi admin untuk menyambungkan akun.");
    claimContactId = m.contactId;

    // Bukti kepemilikan: email Google yang sama persis dengan TEPAT SATU data anggota, atau OTP (claimToken)
    const proven = await googleProvenEmail(userId);
    let byGoogle = false;
    if (proven && m.email?.toLowerCase() === proven) {
      const sama = await db.select({ id: members.id }).from(members).innerJoin(contacts, eq(contacts.id, members.contactId))
        .where(sql`lower(${contacts.email}) = ${proven}`).limit(2);
      byGoogle = sama.length === 1;
    }
    if (!byGoogle) {
      if (!input.claimToken) return gagal(403, "Verifikasi kode diperlukan untuk klaim data anggota.");
      buktiToken = input.claimToken;
    }
  } else {
    if (!name) return gagal(400, "Nama wajib diisi.");
    // Jangan buat data ganda
    const sama = await sameContactMembers(profile);
    if (sama.length) return gagal(409, "Nomor atau email Anda sudah tercatat di data anggota. Muat ulang halaman untuk klaim data tersebut, atau hubungi admin.");
    for (const nomor of new Set([profile.phone, profile.whatsapp])) {
      if (nomor && await phoneTaken(nomor, { profileId: profile.id }))
        return gagal(409, "Nomor HP Anda dipakai akun atau data lain. Ubah di halaman profil atau hubungi admin.");
    }
  }

  // Nomor akun publik hanya disalin ke data lama bila tidak dipakai orang lain
  const bolehSalin = async (v: string | null) =>
    !!v && !(await phoneTaken(v, { profileId: profile.id, memberId: claimId ?? undefined }));
  const salinPhone = claimId && await bolehSalin(profile.phone) ? profile.phone : null;
  const salinWa = claimId && await bolehSalin(profile.whatsapp ?? profile.phone) ? (profile.whatsapp ?? profile.phone) : null;

  const cabang = tenant.refCabangId ? { primaryCabangRefId: tenant.refCabangId } : {};
  try {
    const memberId = await db.transaction(async (tx) => {
      // Kunci baris akun publik: klik ganda tidak boleh membuat dua anggota
      const [locked] = await tx.select({ id: profiles.id }).from(profiles)
        .where(and(eq(profiles.id, profile.id), isNull(profiles.deletedAt))).for("update");
      if (!locked) throw new Batal(409, "Akun ini sudah diproses. Muat ulang halaman.");

      let id: string;
      if (claimId) {
        if (buktiToken) {
          const [bukti] = await tx.delete(verification)
            .where(and(eq(verification.identifier, `claim-member:${buktiToken}`), gt(verification.expiresAt, new Date())))
            .returning({ value: verification.value });
          if (bukti?.value !== claimId) throw new Batal(403, "Verifikasi tidak valid atau kadaluarsa. Ulangi proses klaim.");
        }
        const [row] = await tx.update(members)
          .set({ betterAuthUserId: userId, ...cabang, updatedAt: new Date() })
          .where(and(eq(members.id, claimId), isNull(members.betterAuthUserId)))
          .returning({ id: members.id });
        if (!row) throw new Batal(409, "Data anggota ini sudah punya akun.");
        id = row.id;
        // Data lama tidak ditimpa; hanya yang kosong diisi
        if (claimContactId) {
          await tx.update(contacts).set({
            email: sql`COALESCE(NULLIF(${contacts.email}, ''), ${profile.email})`,
            phone: sql`COALESCE(NULLIF(${contacts.phone}, ''), ${salinPhone})`,
            whatsapp: sql`COALESCE(NULLIF(${contacts.whatsapp}, ''), ${salinWa})`,
            updatedAt: new Date(),
          }).where(eq(contacts.id, claimContactId));
        } else {
          const [c] = await tx.insert(contacts).values({ email: profile.email, phone: salinPhone, whatsapp: salinWa }).returning({ id: contacts.id });
          await tx.update(members).set({ contactId: c!.id }).where(eq(members.id, id));
        }
      } else {
        const [c] = await tx.insert(contacts)
          .values({ email: profile.email, phone: profile.phone, whatsapp: profile.whatsapp ?? profile.phone })
          .returning({ id: contacts.id });
        const [row] = await tx.insert(members).values({
          name, stambukNumber: input.stambuk.trim().slice(0, 30) || null,
          waliSantri: profile.waliSantri, contactId: c!.id, betterAuthUserId: userId, ...cabang,
        }).returning({ id: members.id });
        id = row!.id;
      }

      await joinTenantOnRegister(id, tenant.id, tenant.type, tx);
      await moveHistory(tx, profile.id, id);
      // Riwayat sudah pindah; hapus akun publik supaya email/nomornya tidak terkunci
      await tx.delete(profiles).where(eq(profiles.id, profile.id));
      return id;
    });
    // Form admin yang sedang terbuka tidak boleh menimpa balik
    if (claimId) await bumpEditVersion(memberId, "", true);
    return { ok: true, memberId };
  } catch (err) {
    if (err instanceof Batal) return gagal(err.status, err.message);
    throw err;
  }
}
