"use server";

import { after } from "next/server";
import { needsApproval, requestChange, notifyDirectChange, stripPublicFlags, cancelRequest } from "@/lib/member-change.server";
import { isSafeExternalUrl, safeLinkInput } from "@/lib/safe-url";
import { notifyMembershipActivated } from "@/lib/membership-activated.server";
import { eq, and, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  user,
  db,
  members,
  tenantMemberships,
  contacts,
  addresses,
  socialMedias,
  generateMemberNumber,
  syncAutoTenantMemberships,
  encryptPii,
  hashPiiForLookup,
  createTenantDb,
  getSetting,
} from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { claimEditLock, LOCK_LOST_MESSAGE } from "@/lib/member-lock.server";
import { saveBusinesses, saveEducations, savePesantren, saveProfessionals, CollectionInputError, type ProfessionalInput } from "@/lib/member-data/collections.server";
import { canEdit, canDelete, canManageMembership } from "@/lib/permissions";
import { canTenantUnlink, unlinkMemberAccount } from "@/lib/member-unlink.server";
import { canControlMemberIdentity, IDENTITY_DENIED_MESSAGE } from "@/lib/member-access.server";
import { phoneTaken } from "@/lib/find-user-by-phone";
import { normalizePhone }  from "@/lib/phone";
import { issueActivationCode, CODE_HOURS } from "@/lib/activation-code.server";
import { waAppUrl } from "@/lib/wa-notify";
import { sendWaNotification } from "@/lib/whatsapp";
import { sendMailForTenant } from "@/lib/mail-dispatch.server";
import { sendPlatformMail } from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";
import { waTextToEmailHtml } from "@/lib/wa-notify";
import { hasPaymentRequirement } from "@/lib/membership-config";
import { generateForumMembershipNumber } from "@/lib/forum-membership-number.server";
import type { MembershipConfigData } from "../settings/actions";

// ─── Types ─────────────────────────────────────────────────────────────────
// Catatan: phone/email/address sudah dipindah ke helper tables (contacts, addresses)
// MemberFormData ini untuk Step 1 form wizard — data wajib + data pribadi dasar
// Step 2–4 (kontak, pendidikan, usaha) akan ditangani oleh actions terpisah

export type MemberFormData = {
  name: string;
  stambukNumber?: string;
  nik?: string;
  gender?: "male" | "female";
  birthRegencyId?: number;     // FK ke ref_regencies — untuk lahir di Indonesia
  birthPlaceText?: string;     // Teks bebas: kota/negara jika LN atau data lama
  birthDate?: string;          // YYYY-MM-DD
  graduationYear?:   number;           // Tahun lulus/keluar PM Gontor
  graduationPeriod?: "awal" | "akhir"; // khusus angkatan 1999
  professionId?:     number;           // FK ke ref_professions
  waliSantri?:       "gontor" | "alumni" | "lain" | "bukan";
  primaryCabangRefId?: string;         // FK ke ref_ikpm_cabang — PC IKPM resmi anggota
  // Data keanggotaan cabang
  status?: "active" | "inactive" | "alumni";
  joinedAt?: string;           // YYYY-MM-DD
};

type ActionResult =
  | { success: true; memberId: string }
  | { success: false; error: string };

// ─── Helpers ────────────────────────────────────────────────────────────────

// graduationYear (Tahun Lulus KMI) wajib diisi dan harus tahun 4-digit lengkap — cegah entri
// disingkat 2 digit (mis. "99" dikira mewakili 1999) yang valid secara numerik tapi salah
// secara semantik. Dipakai createMemberAction + updateMemberAction (satu-satunya caller:
// step1-identity.tsx, selalu kirim Step 1 penuh — bukan partial update, aman divalidasi keras).
function validateGraduationYear(year: number | undefined): string | null {
  if (!year) return "Tahun lulus KMI wajib diisi.";
  if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear()) {
    return `Tahun lulus KMI harus 4 digit tahun lengkap (mis. 1999), bukan disingkat 2 digit seperti "99".`;
  }
  return null;
}

function sanitize(data: MemberFormData) {
  return {
    name: data.name.trim(),
    stambukNumber: data.stambukNumber?.trim() || null,
    // NIK dienkripsi at-rest — nikHash (blind index) dihitung dari nilai ASLI
    // (belum enkripsi) supaya deterministik, dipakai untuk cek NIK ganda.
    nik:     encryptPii(data.nik),
    nikHash: hashPiiForLookup(data.nik),
    gender: data.gender || null,
    birthRegencyId: data.birthRegencyId ?? null,
    birthPlaceText: data.birthPlaceText?.trim() || null,
    birthDate: data.birthDate || null,
    graduationYear:   data.graduationYear || null,
    graduationPeriod: data.graduationYear === 1999 ? (data.graduationPeriod ?? null) : null,
    professionId:     data.professionId ?? null,
    waliSantri:       data.waliSantri ?? null,
    primaryCabangRefId: data.primaryCabangRefId ?? null,
  };
}

/** Buang kolom yang harus lewat persetujuan anggota. */
function withoutSensitive(v: ReturnType<typeof sanitize>) {
  const { name, nik, nikHash, birthDate, graduationYear, graduationPeriod, ...rest } = v;
  return rest;
}

export async function cancelMemberChangeAction(slug: string, memberId: string, requestId: string): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };
  await cancelRequest(access.tenant.id, requestId);
  revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
  return { success: true };
}

// ─── CREATE ─────────────────────────────────────────────────────────────────

export async function createMemberAction(
  slug: string,
  data: MemberFormData
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  if (!data.name?.trim()) {
    return { success: false, error: "Nama anggota wajib diisi." };
  }
  if (!data.primaryCabangRefId?.trim()) {
    return { success: false, error: "PC IKPM Cabang wajib dipilih." };
  }
  if (!data.birthRegencyId && !data.birthPlaceText?.trim()) {
    return { success: false, error: "Tempat lahir wajib diisi (pilih kabupaten/kota atau isi luar negeri)." };
  }

  const graduationYearError = validateGraduationYear(data.graduationYear);
  if (graduationYearError) return { success: false, error: graduationYearError };

  try {
    // Generate nomor anggota global via PostgreSQL SEQUENCE
    const memberNumber = await generateMemberNumber(db, data.birthDate ?? null);

    const [newMember] = await db
      .insert(members)
      .values({
        ...sanitize(data),
        memberNumber,
      })
      .returning({ id: members.id });

    // Catat keanggotaan di tenant ini. forumStatus HANYA relevan untuk tenant forum.
    // REVISI 2026-09-17 (docs/arsitektur-gabung-forum.md § 2/§ 5, superseded sebagian dari
    // § 22.5 docs/arsitektur-import-anggota.md YANG KHUSUS bagian createMemberAction — § 22.5
    // untuk IMPORT EXCEL TETAP TIDAK BERUBAH): admin tambah 1 anggota manual sekarang IKUT
    // config campaign wajib forum ini — kalau campaign wajib → tetap "pending" (menunggu
    // bayar+approve, sama seperti self-join berbayar), kalau TIDAK ada kewajiban campaign →
    // langsung "active" (tindakan admin dianggap otoritatif, sama seperti import yang sudah
    // punya nomor) + generate Nomor Keanggotaan sekali (reuse generator yang sama persis
    // dipakai joinForumAction/activateForumMembershipIfApplicable).
    const isForumTenant = access.tenant.tenantType === "forum";
    let forumStatus: "pending" | "active" | null = null;
    let membershipNumber: string | null = null;

    if (isForumTenant) {
      const tenantDb = createTenantDb(slug);
      const config = await getSetting<MembershipConfigData>(tenantDb, "membership_config", "forum");
      const paymentRequired = hasPaymentRequirement(config);
      forumStatus = paymentRequired ? "pending" : "active";
      if (!paymentRequired && config?.membershipNumberFormat) {
        membershipNumber = await generateForumMembershipNumber({
          tenantId: access.tenant.id,
          memberId: newMember.id,
          format:   config.membershipNumberFormat,
          joinDate: new Date(),
        });
      }
    }

    await db.insert(tenantMemberships).values({
      tenantId: access.tenant.id,
      memberId: newMember.id,
      status: data.status ?? "active",
      joinedAt: data.joinedAt ?? null,
      registeredVia: "admin",
      membershipType: access.tenant.tenantType,
      forumStatus,
      membershipNumber,
      approvedAt: forumStatus === "active" ? new Date() : null,
    });

    // Auto-sync keanggotaan ke tenant PC IKPM Cabang & Marhalah jika tenant tersebut ada & aktif
    await syncAutoTenantMemberships(
      db,
      newMember.id,
      data.primaryCabangRefId,
      data.graduationYear,
      data.graduationPeriod,
    );

    revalidatePath(`/app/${slug}/members`);
    return { success: true, memberId: newMember.id };

  } catch (err) {
    console.error("[createMemberAction]", err);
    const msg = err instanceof Error ? err.message : "Gagal menyimpan.";
    if (msg.includes("members_nik_hash_not_null_unique")) {
      return { success: false, error: "NIK sudah terdaftar di sistem." };
    }
    return { success: false, error: `Gagal: ${msg}` };
  }
}

// ─── UPDATE ─────────────────────────────────────────────────────────────────

export async function updateMemberAction(
  slug: string,
  memberId: string,
  data: MemberFormData,
  editToken?: string
): Promise<ActionResult> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  // Pastikan anggota ini memang milik tenant ini
  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, memberId)
      )
    )
    .limit(1);

  if (!membership) return { success: false, error: "Anggota tidak ditemukan." };
  if (!(await claimEditLock(memberId, editToken, access.userId)))
    return { success: false, error: LOCK_LOST_MESSAGE };

  if (!data.name?.trim()) {
    return { success: false, error: "Nama anggota wajib diisi." };
  }
  if (!data.primaryCabangRefId?.trim()) {
    return { success: false, error: "PC IKPM Cabang wajib dipilih." };
  }
  if (!data.birthRegencyId && !data.birthPlaceText?.trim()) {
    return { success: false, error: "Tempat lahir wajib diisi (pilih kabupaten/kota atau isi luar negeri)." };
  }

  const graduationYearError = validateGraduationYear(data.graduationYear);
  if (graduationYearError) return { success: false, error: graduationYearError };

  try {
    // Anggota punya akun: identitas sensitif tidak ditulis sekarang, menunggu persetujuannya (ADR-0007)
    const wait = await needsApproval(memberId, access.userId);
    const pending = wait && await requestChange({
      slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId,
      incoming: {
        name: data.name, nik: data.nik ?? "", birthDate: data.birthDate ?? "",
        graduationYear: data.graduationYear ?? null,
        graduationPeriod: data.graduationYear === 1999 ? (data.graduationPeriod ?? null) : null,
      },
    });
    // Anggota yang dibuat via jalur lain (self-service register, buat owner pertama dari
    // platform admin, import massal) bisa saja belum punya No. Anggota — sengaja ditunda
    // sampai tanggal lahir benar-benar diketahui, sama seperti pattern di
    // PATCH /api/akun/member-data. `createMemberAction` (admin buat baru) SELALU generate
    // langsung — hanya jalur UPDATE ini yang sebelumnya tidak pernah cek sama sekali. Kalau
    // admin melengkapi tanggal lahir lewat form edit ini, No. Anggota wajib ikut ter-generate
    // di titik yang sama — bug ditemukan dari testing user 2026-07-25.
    const [existingMember] = await db
      .select({ memberNumber: members.memberNumber, graduationYear: members.graduationYear, graduationPeriod: members.graduationPeriod, birthDate: members.birthDate })
      .from(members)
      .where(eq(members.id, memberId))
      .limit(1);
    const numberBirthDate = wait ? existingMember?.birthDate : data.birthDate;
    const memberNumberPatch = existingMember && !existingMember.memberNumber && (!wait || numberBirthDate)
      ? { memberNumber: await generateMemberNumber(db, numberBirthDate ?? null) }
      : {};

    // Update data identitas global
    await db
      .update(members)
      .set({ ...(wait ? withoutSensitive(sanitize(data)) : sanitize(data)), ...memberNumberPatch, updatedAt: new Date() })
      .where(eq(members.id, memberId));

    // Update status keanggotaan di cabang ini
    await db
      .update(tenantMemberships)
      .set({
        status: data.status ?? "active",
        joinedAt: data.joinedAt ?? null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tenantMemberships.tenantId, access.tenant.id),
          eq(tenantMemberships.memberId, memberId)
        )
      );

    // Auto-sync keanggotaan ke tenant PC IKPM Cabang & Marhalah jika tenant tersebut ada & aktif
    await syncAutoTenantMemberships(
      db,
      memberId,
      data.primaryCabangRefId,
      wait ? existingMember?.graduationYear ?? undefined : data.graduationYear,
      wait ? (existingMember?.graduationPeriod as "awal" | "akhir" | null) ?? undefined : data.graduationPeriod,
    );
    if (!pending) after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "identitas" }));

    revalidatePath(`/app/${slug}/members`);
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true, memberId };

  } catch (err) {
    console.error("[updateMemberAction]", err);
    const msg = err instanceof Error ? err.message : "Gagal menyimpan.";
    if (msg.includes("members_nik_hash_not_null_unique")) {
      return { success: false, error: "NIK sudah terdaftar di sistem." };
    }
    return { success: false, error: `Gagal: ${msg}` };
  }
}

// ─── UPSERT KONTAK, ALAMAT, SOSIAL MEDIA (Step 2 Wizard) ───────────────────

export type Step2ContactData = {
  // Kontak
  phone?:           string;
  whatsapp?:        string;
  email?:           string;
  isPhonePublic?:    boolean;
  isWhatsappPublic?: boolean;
  isEmailPublic?:    boolean;
  // Domisili (langsung di tabel members)
  domicileStatus?: "permanent" | "temporary";
  domicileTenantId?: string;
  // Alamat rumah
  // NULL/undefined = Indonesia; diisi = luar negeri (nama negara)
  addressCountry?: string;
  addressProvinceId?: number;
  addressRegencyId?: number;
  addressDistrictId?: number;
  addressVillageId?: number;
  addressDetail?: string;
  addressPostalCode?: string;
  // Sosial media
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  twitter?: string;
  youtube?: string;
  tiktok?: string;
  website?: string;
};

export async function upsertMemberContactAction(
  slug: string,
  memberId: string,
  data: Step2ContactData,
  editToken?: string
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  // Pastikan anggota milik tenant ini
  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, memberId)
      )
    )
    .limit(1);
  if (!membership) return { success: false, error: "Anggota tidak ditemukan." };
  if (!(await claimEditLock(memberId, editToken, access.userId)))
    return { success: false, error: LOCK_LOST_MESSAGE };

  if (data.addressCountry?.trim()) {
    // Overseas
  } else {
    if (!data.addressProvinceId || !data.addressRegencyId || !data.addressDistrictId) {
      return { success: false, error: "Alamat rumah wajib diisi minimal sampai tingkat Kecamatan." };
    }
  }
  if (!data.addressDetail?.trim()) {
    return { success: false, error: "Detail alamat domisili wajib diisi." };
  }

  try {
    // Anggota punya akun: HP/WA/email + flag publiknya menunggu persetujuan (ADR-0007)
    const wait = await needsApproval(memberId, access.userId);

    // Ambil ID helper tables yang sudah ada di member ini
    const [member] = await db
      .select({
        contactId: members.contactId,
        homeAddressId: members.homeAddressId,
        socialMediaId: members.socialMediaId,
        domicileTenantId: members.domicileTenantId,
      })
      .from(members)
      .where(eq(members.id, memberId))
      .limit(1);

    // ── Upsert contacts ──────────────────────────────────────────────────────
    const hasContact = data.phone || data.whatsapp || data.email;
    let finalContactId = member.contactId;

    // HP/WA/email = identitas login & kanal OTP (login, klaim, checkout): perubahan dibatasi
    if (hasContact || member.contactId) {
      const [current] = member.contactId
        ? await db
            .select({ phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email })
            .from(contacts)
            .where(eq(contacts.id, member.contactId))
            .limit(1)
        : [];
      const changed =
        normalizePhone(data.phone)    !== normalizePhone(current?.phone) ||
        normalizePhone(data.whatsapp) !== normalizePhone(current?.whatsapp) ||
        (data.email?.trim().toLowerCase() || "") !== (current?.email?.trim().toLowerCase() || "");
      // Berakun: persetujuan anggota yang jadi pengaman. Tanpa akun: pembatasan lama tetap
      if (changed && !wait && !(await canControlMemberIdentity(access.tenant.id, memberId, access.userId)))
        return { success: false, error: IDENTITY_DENIED_MESSAGE };
      // Nomor baru tidak boleh milik anggota atau akun lain (dipakai masuk dan OTP); yang tidak diubah dibiarkan
      const lama = [normalizePhone(current?.phone), normalizePhone(current?.whatsapp)];
      for (const nomor of new Set([normalizePhone(data.phone), normalizePhone(data.whatsapp)])) {
        if (nomor && !lama.includes(nomor) && await phoneTaken(nomor, { memberId }))
          return { success: false, error: "Nomor HP/WhatsApp itu sudah dipakai anggota atau akun lain." };
      }
    }

    const pending = wait && await requestChange({
      slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId,
      incoming: {
        phone: data.phone ?? "", whatsapp: data.whatsapp ?? "", email: data.email ?? "",
        isPhonePublic: data.isPhonePublic, isWhatsappPublic: data.isWhatsappPublic, isEmailPublic: data.isEmailPublic,
      },
    });

    if (!wait && (hasContact || member.contactId)) {
      const contactPayload = {
        phone:            normalizePhone(data.phone),
        whatsapp:         normalizePhone(data.whatsapp),
        email:            data.email?.trim().toLowerCase() || null,
        ...(typeof data.isPhonePublic    === "boolean" && { isPhonePublic: data.isPhonePublic }),
        ...(typeof data.isWhatsappPublic === "boolean" && { isWhatsappPublic: data.isWhatsappPublic }),
        ...(typeof data.isEmailPublic    === "boolean" && { isEmailPublic: data.isEmailPublic }),
      };
      if (member.contactId) {
        await db
          .update(contacts)
          .set({ ...contactPayload, updatedAt: new Date() })
          .where(eq(contacts.id, member.contactId));
      } else {
        const [c] = await db
          .insert(contacts)
          .values(contactPayload)
          .returning({ id: contacts.id });
        finalContactId = c.id;
      }
    }

    // ── Upsert addresses ─────────────────────────────────────────────────────
    const hasAddress =
      data.addressCountry ||
      data.addressProvinceId ||
      data.addressRegencyId ||
      data.addressDistrictId ||
      data.addressVillageId ||
      data.addressDetail ||
      data.addressPostalCode;
    let finalAddressId = member.homeAddressId;

    if (hasAddress || member.homeAddressId) {
      const isOverseas = !!data.addressCountry;
      const addressPayload = {
        label: "rumah" as const,
        country:    data.addressCountry?.trim()  || null,
        // Jika luar negeri, kosongkan semua field wilayah Indonesia
        provinceId: isOverseas ? null : (data.addressProvinceId ?? null),
        regencyId:  isOverseas ? null : (data.addressRegencyId  ?? null),
        districtId: isOverseas ? null : (data.addressDistrictId ?? null),
        villageId:  isOverseas ? null : (data.addressVillageId  ?? null),
        detail: data.addressDetail?.trim() || null,
        postalCode: data.addressPostalCode?.trim() || null,
      };
      if (member.homeAddressId) {
        await db
          .update(addresses)
          .set({ ...addressPayload, updatedAt: new Date() })
          .where(eq(addresses.id, member.homeAddressId));
      } else {
        const [a] = await db
          .insert(addresses)
          .values(addressPayload)
          .returning({ id: addresses.id });
        finalAddressId = a.id;
      }
    }

    // ── Upsert social_medias ─────────────────────────────────────────────────
    const hasSocial =
      data.instagram || data.facebook || data.linkedin ||
      data.twitter || data.youtube || data.tiktok || data.website;
    let finalSocialMediaId = member.socialMediaId;

    if (hasSocial || member.socialMediaId) {
      const socialPayload = {
        instagram: safeLinkInput(data.instagram),
        facebook: safeLinkInput(data.facebook),
        linkedin: safeLinkInput(data.linkedin),
        twitter: safeLinkInput(data.twitter),
        youtube: safeLinkInput(data.youtube),
        tiktok: safeLinkInput(data.tiktok),
        website: safeLinkInput(data.website),
      };
      if (member.socialMediaId) {
        await db
          .update(socialMedias)
          .set({ ...socialPayload, updatedAt: new Date() })
          .where(eq(socialMedias.id, member.socialMediaId));
      } else {
        const [s] = await db
          .insert(socialMedias)
          .values(socialPayload)
          .returning({ id: socialMedias.id });
        finalSocialMediaId = s.id;
      }
    }

    // ── Update members ───────────────────────────────────────────────────────
    await db
      .update(members)
      .set({
        contactId: finalContactId,
        homeAddressId: finalAddressId,
        socialMediaId: finalSocialMediaId,
        domicileStatus: data.domicileStatus ?? null,
        // Tenant domisili ditetapkan sekali; tidak pindah hanya karena tenant lain mengedit
        domicileTenantId: member.domicileTenantId ?? access.tenant.id,
        updatedAt: new Date(),
      })
      .where(eq(members.id, memberId));

    if (!pending) after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "kontak & alamat" }));
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true };

  } catch (err) {
    console.error("[upsertMemberContactAction]", err);
    const msg = err instanceof Error ? err.message : "Gagal menyimpan.";
    return { success: false, error: `Gagal: ${msg}` };
  }
}

// ─── SAVE RIWAYAT PENDIDIKAN (Step 3 Wizard) ────────────────────────────────

export type EducationEntryData = {
  id?: string;          // id entri yang sudah ada — diubah di tempat
  level: string;
  institutionName: string;
  major?: string;
  startYear?: number;
  endYear?: number;
  isGontor: boolean;
  gontorCampus?: string;
};

export type OwnedPesantrenEntryData = {
  id?: string;          // id entri yang sudah ada — diubah di tempat
  name: string;
  tahunBerdiri?: number | null;
  luasArea?: string;
  namaPimpinan?: string;
  hpPimpinan?: string;
  kurikulum?: string;
  jenisPondok?: string;
  modelPendidikan?: string;
  kategoriSantri?: string;
  santriPutra?: number | null;
  santriPutri?: number | null;
  asatidz?: number | null;
  asatidzah?: number | null;
  offeredTags?: string[];
  neededTags?: string[];
  phone?: string;
  whatsapp?: string;
  email?: string;
  isPhonePublic?: boolean;
  isWhatsappPublic?: boolean;
  addressCountry?: string;
  addressProvinceId?: number;
  addressRegencyId?: number;
  addressDistrictId?: number;
  addressVillageId?: number;
  addressDetail?: string;
  addressPostalCode?: string;
  latitude?: number | null; longitude?: number | null; showMap?: boolean;
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  twitter?: string;
  youtube?: string;
  tiktok?: string;
  website?: string;
  // Foto — URL langsung (bukan FK), dari media library tenant
  coverUrl?: string;
};

export async function saveMemberEducationsAction(
  slug: string,
  memberId: string,
  entries: EducationEntryData[],
  editToken?: string
): Promise<{ success: boolean; error?: string; ids?: (string | null)[] }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  // Pastikan anggota milik tenant ini
  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, memberId)
      )
    )
    .limit(1);
  if (!membership) return { success: false, error: "Anggota tidak ditemukan." };
  if (!(await claimEditLock(memberId, editToken, access.userId)))
    return { success: false, error: LOCK_LOST_MESSAGE };

  try {
    const ids = await saveEducations(memberId, entries);
    after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "pendidikan" }));
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true, ids };
  } catch (err) {
    console.error("[saveMemberEducationsAction]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
}

// ─── SAVE DATA PESANTREN MILIK / KELOLAAN (Step 5 Wizard) ───────────────────

export async function saveMemberOwnedPesantrenAction(
  slug: string,
  memberId: string,
  entries: OwnedPesantrenEntryData[],
  editToken?: string
): Promise<{ success: boolean; error?: string; ids?: (string | null)[] }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };

  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, access.tenant.id), eq(tenantMemberships.memberId, memberId)))
    .limit(1);
  if (!membership) return { success: false, error: "Anggota tidak ditemukan." };
  if (!(await claimEditLock(memberId, editToken, access.userId)))
    return { success: false, error: LOCK_LOST_MESSAGE };

  try {
    const ids = await savePesantren(memberId, (await needsApproval(memberId, access.userId)) ? stripPublicFlags(entries) : entries);
    after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "pesantren" }));
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true, ids };
  } catch (err) {
    console.error("[saveMemberOwnedPesantrenAction]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
}

// ─── SAVE PROFESIONAL + FOTO (halaman Edit) ─────────────────────────────────

/** Izin anggota + anggota milik tenant + kunci edit. null = boleh. */
async function guardMemberEdit(slug: string, memberId: string, editToken?: string): Promise<string | null> {
  const access = await getTenantAccess(slug);
  if (!access || !canEdit(access.tenantUser, "anggota")) return "Akses ditolak.";
  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, access.tenant.id), eq(tenantMemberships.memberId, memberId)))
    .limit(1);
  if (!membership) return "Anggota tidak ditemukan.";
  if (!(await claimEditLock(memberId, editToken, access.userId))) return LOCK_LOST_MESSAGE;
  return null;
}

export async function saveMemberProfessionalsAction(
  slug: string,
  memberId: string,
  entries: ProfessionalInput[],
  editToken?: string
): Promise<{ success: boolean; error?: string; ids?: (string | null)[] }> {
  if (!Array.isArray(entries) || entries.length > 50) return { success: false, error: "Data tidak valid." };
  const denied = await guardMemberEdit(slug, memberId, editToken);
  if (denied) return { success: false, error: denied };
  const access = (await getTenantAccess(slug))!;
  try {
    const ids = await saveProfessionals(memberId, (await needsApproval(memberId, access.userId)) ? stripPublicFlags(entries) : entries);
    after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "profesional" }));
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true, ids };
  } catch (err) {
    if (err instanceof CollectionInputError) return { success: false, error: err.message };
    console.error("[saveMemberProfessionalsAction]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
}

export async function saveMemberPhotoAction(
  slug: string,
  memberId: string,
  photoUrl: string | null,
  editToken?: string
): Promise<{ success: boolean; error?: string }> {
  const url = photoUrl?.trim() || null;
  if (url && !isSafeExternalUrl(url)) return { success: false, error: "URL foto tidak valid." };
  const denied = await guardMemberEdit(slug, memberId, editToken);
  if (denied) return { success: false, error: denied };
  const access = (await getTenantAccess(slug))!;
  await db.update(members).set({ photoUrl: url, updatedAt: new Date() }).where(eq(members.id, memberId));
  after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "foto" }));
  revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
  return { success: true };
}

// ─── SAVE DATA USAHA (Step 4 Wizard) ─────────────────────────────────────────

export type BusinessEntryData = {
  id?: string;          // id entri yang sudah ada — diubah di tempat
  // Identitas
  name: string;
  brand?: string;
  description?: string;
  // Klasifikasi (category + sector wajib di DB)
  category: string;
  sector: string;
  businessFields?: string[];
  offeredTags?: string[];
  neededTags?: string[];
  legality?: string;
  position?: string;
  // Skala
  employees?: string;
  branches?: string;
  revenue?: string;
  // Alamat usaha — NULL/undefined = Indonesia, diisi = luar negeri (nama negara)
  addressCountry?: string;
  addressProvinceId?: number;
  addressRegencyId?: number;
  addressDistrictId?: number;
  addressVillageId?: number;
  addressDetail?: string;
  addressPostalCode?: string;
  latitude?: number | null; longitude?: number | null; showMap?: boolean;
  // Kontak usaha
  phone?: string;
  whatsapp?: string;
  email?: string;
  // Sosial media usaha
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  twitter?: string;
  youtube?: string;
  tiktok?: string;
  website?: string;
  // Foto — URL langsung (bukan FK), dari media library tenant
  coverUrl?: string;
  logoUrl?: string;
};

export async function saveMemberBusinessesAction(
  slug: string,
  memberId: string,
  entries: BusinessEntryData[],
  editToken?: string
): Promise<{ success: boolean; error?: string; ids?: (string | null)[] }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  // Pastikan anggota milik tenant ini
  const [membership] = await db
    .select({ id: tenantMemberships.id })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, access.tenant.id),
        eq(tenantMemberships.memberId, memberId)
      )
    )
    .limit(1);
  if (!membership) return { success: false, error: "Anggota tidak ditemukan." };
  if (!(await claimEditLock(memberId, editToken, access.userId)))
    return { success: false, error: LOCK_LOST_MESSAGE };

  try {
    const ids = await saveBusinesses(memberId, (await needsApproval(memberId, access.userId)) ? stripPublicFlags(entries) : entries);
    after(() => notifyDirectChange({ slug, tenantId: access.tenant.id, memberId, actorUserId: access.userId, section: "usaha" }));
    revalidatePath(`/app/${slug}/members/${memberId}`, "layout");
    return { success: true, ids };
  } catch (err) {
    if (err instanceof CollectionInputError) return { success: false, error: err.message };
    console.error("[saveMemberBusinessesAction]", err);
    return { success: false, error: "Gagal menyimpan." };
  }
}

// ─── DELETE (hapus dari cabang, bukan dari global) ──────────────────────────

export async function removeMemberFromTenantAction(
  slug: string,
  memberId: string
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canDelete(access.tenantUser, "anggota")) return { success: false as const, error: "Akses ditolak." };

  try {
    await db
      .delete(tenantMemberships)
      .where(
        and(
          eq(tenantMemberships.tenantId, access.tenant.id),
          eq(tenantMemberships.memberId, memberId)
        )
      );

    revalidatePath(`/app/${slug}/members`);
    return { success: true };

  } catch (err) {
    console.error("[removeMemberFromTenantAction]", err);
    return { success: false, error: "Gagal menghapus." };
  }
}

// ─── Kode Aktivasi / Reset Akun (ADR-0006) — admin tidak pernah mengisi password ────

export async function issueActivationCodeAction(
  slug: string,
  memberId: string,
  delivery: "send" | "show",
): Promise<{ success: boolean; error?: string; code?: string; url?: string; sentTo?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };

  try {
    const [member] = await db
      .select({ name: members.name, userId: members.betterAuthUserId, phone: contacts.phone, whatsapp: contacts.whatsapp, contactEmail: contacts.email, loginEmail: user.email })
      .from(tenantMemberships)
      .innerJoin(members, eq(members.id, tenantMemberships.memberId))
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .leftJoin(user, eq(user.id, members.betterAuthUserId))
      .where(and(eq(tenantMemberships.tenantId, access.tenant.id), eq(tenantMemberships.memberId, memberId)))
      .limit(1);
    if (!member) return { success: false, error: "Anggota tidak ditemukan." };

    // Kode yang terlihat admin bisa dipakai admin sendiri → hanya bila tenant ini mengendalikan identitasnya
    // Sudah punya akun → kode tidak pernah ditampilkan ke pengurus (bisa dipakai masuk sebagai anggota)
    if (delivery === "show" && member.userId)
      return { success: false, error: "Anggota ini sudah punya akun. Kode hanya bisa dikirim langsung ke anggota." };
    const controllable = await canControlMemberIdentity(access.tenant.id, memberId, access.userId);
    if (delivery === "show" && !controllable)
      return { success: false, error: "Kode hanya bisa dikirim langsung ke anggota ini. Gunakan “Kirim ke anggota”." };

    // Selain itu kode hanya lewat email PLATFORM: SMTP, WhatsApp, dan domain milik tenant bisa dibaca pengurus
    // Anggota berakun juga: kode di HP gateway/SMTP tenant = pengurus bisa masuk dan menyetujui atas namanya
    const tenantChannel = controllable && !member.userId;
    const phone = tenantChannel ? member.whatsapp || member.phone : null;
    // Sudah punya akun → hanya ke email LOGIN; email kontak bisa berisi alamat yang diisi pengurus
    const email = member.loginEmail ?? member.contactEmail;
    if (delivery === "send" && !email && !phone)
      return { success: false, error: tenantChannel
        ? "Anggota ini belum punya email atau nomor WhatsApp."
        : "Untuk anggota ini kode hanya bisa dikirim ke emailnya, dan emailnya belum ada." };

    if (!checkRateLimit(`aktivasi-terbit:${memberId}`, 3, 15 * 60_000).allowed
      || !checkRateLimit(`aktivasi-admin:${access.userId}`, 30, 60 * 60_000).allowed)
      return { success: false, error: "Terlalu sering membuat kode. Coba lagi beberapa menit lagi." };
    const { code, linkId } = await issueActivationCode(memberId, access.userId);
    const url = tenantChannel
      ? await waAppUrl(slug, `/aktivasi?k=${linkId}`)
      : `${(process.env.BETTER_AUTH_URL ?? "").replace(/\/$/, "")}/${slug}/aktivasi?k=${linkId}`;
    if (delivery === "show") return { success: true, code, url };

    const message = `Kode aktivasi akun ${access.tenant.name}: ${code}\nBuka ${url} lalu masukkan kode dan password baru. Berlaku ${CODE_HOURS} jam. Abaikan bila Anda tidak memintanya.`;
    const sent: string[] = [];
    if (email) {
      const mail = { to: email, subject: "Kode Aktivasi Akun", html: waTextToEmailHtml(message) };
      const r = tenantChannel ? await sendMailForTenant(createTenantDb(slug), mail) : await sendPlatformMail(mail);
      if (r.ok) sent.push("email");
    }
    if (phone) {
      const r = await sendWaNotification({ slug, event: "otp_reset_password", to: phone, message, skipEventToggle: true });
      if (r.ok) sent.push("WhatsApp");
    }
    if (!sent.length) return { success: false, error: "Kode gagal terkirim. Periksa pengaturan email/WhatsApp." };
    return { success: true, sentTo: sent.join(" dan ") };
  } catch (err) {
    console.error("[issueActivationCodeAction]", err);
    return { success: false, error: "Gagal membuat kode." };
  }
}

// ── Lepas akun (salah klaim) — docs/arsitektur-login-google.md § 9 ────────────────
export async function unlinkMemberAccountAction(slug: string, memberId: string, reason: string, clearPhones: boolean, newEmail?: string) {
  const access = await getTenantAccess(slug);
  if (!access || !canManageMembership(access.tenantUser)) return { success: false, error: "Akses ditolak." };
  try {
    if (!(await canTenantUnlink(access.tenant.id, memberId, access.userId)))
      return { success: false, error: "Akun anggota ini tidak bisa dilepas dari sini." };
    const r = await unlinkMemberAccount({
      memberId, reason: String(reason), clearPhones: clearPhones === true,
      actorType: "tenant", actorId: access.userId, tenantId: access.tenant.id,
      newEmail: newEmail ? String(newEmail) : undefined,
    });
    if (!r.ok) return { success: false, error: r.error };
    revalidatePath(`/app/${slug}/members/${memberId}`);
    return { success: true };
  } catch (err) {
    console.error("[unlinkMemberAccountAction]", err);
    return { success: false, error: "Gagal melepas akun." };
  }
}

// ── Aksi admin forum: Approve/Tolak/Suspend/Aktifkan Kembali ──────────────────────
// Kapabilitas MANUAL opsional (docs/arsitektur-gabung-forum.md § 5) — TIDAK mengubah alur
// default joinForumAction/activateForumMembershipIfApplicable, yang tetap berjalan tanpa
// approval gate. Guard identik di keempatnya: tenant harus forum, baris target harus
// genuinely membershipType='forum' milik tenant ini (JANGAN percaya memberId mentah dari
// client tanpa scope tenant). Baca+cek+tulis dibungkus SATU transaksi dengan row lock
// (`FOR UPDATE`, pola sama generateForumMembershipNumber()) — mencegah race double-klik
// admin memproses baris yang sama dua kali secara bersamaan (mis. approve 2x paralel
// menghasilkan 2 Nomor Keanggotaan ter-generate untuk 1 orang).
type ForumMembershipRow = { id: string; forumStatus: string | null; membershipNumber: string | null };

async function loadForumMembershipForUpdate(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  tenantId: string,
  memberId: string,
): Promise<ForumMembershipRow | null> {
  const [row] = await tx
    .select({
      id:          tenantMemberships.id,
      forumStatus: tenantMemberships.forumStatus,
      membershipNumber: tenantMemberships.membershipNumber,
    })
    .from(tenantMemberships)
    .where(sql`${tenantMemberships.tenantId} = ${tenantId}
      AND ${tenantMemberships.memberId} = ${memberId}
      AND ${tenantMemberships.membershipType} = 'forum'
      FOR UPDATE`)
    .limit(1);
  return row ?? null;
}

export async function approveForumMembershipAction(
  slug: string, memberId: string,
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };
  if (access.tenant.tenantType !== "forum") return { success: false, error: "Bukan tenant forum." };

  try {
    const result = await db.transaction(async (tx) => {
      const row = await loadForumMembershipForUpdate(tx, access.tenant.id, memberId);
      if (!row) return { success: false as const, error: "Anggota forum tidak ditemukan." };
      // 'rejected' boleh disetujui kembali oleh admin (anggota sendiri tidak bisa — docs § 9g).
      if (row.forumStatus !== "pending" && row.forumStatus !== "rejected") {
        return { success: false as const, error: "Status saat ini bukan 'Menunggu Persetujuan' atau 'Ditolak'." };
      }

      let membershipNumber = row.membershipNumber;
      if (!membershipNumber) {
        const tenantDb = createTenantDb(slug);
        const config = await getSetting<MembershipConfigData>(tenantDb, "membership_config", "forum");
        if (config?.membershipNumberFormat) {
          membershipNumber = await generateForumMembershipNumber({
            tenantId: access.tenant.id,
            memberId,
            format:   config.membershipNumberFormat,
            joinDate: new Date(),
          });
        }
      }

      await tx.update(tenantMemberships)
        .set({ forumStatus: "active", membershipNumber, approvedAt: new Date(), updatedAt: new Date() })
        .where(eq(tenantMemberships.id, row.id));

      return { success: true as const };
    });

    if (result.success) {
      void notifyMembershipActivated({ slug, memberId });
      revalidatePath(`/app/${slug}/members`);
      revalidatePath(`/app/${slug}/members/${memberId}`);
    }
    return result;
  } catch (err) {
    console.error("[approveForumMembershipAction]", err);
    return { success: false, error: "Gagal menyetujui keanggotaan." };
  }
}

export async function rejectForumMembershipAction(
  slug: string, memberId: string,
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };
  if (access.tenant.tenantType !== "forum") return { success: false, error: "Bukan tenant forum." };

  try {
    const result = await db.transaction(async (tx) => {
      const row = await loadForumMembershipForUpdate(tx, access.tenant.id, memberId);
      if (!row) return { success: false as const, error: "Anggota forum tidak ditemukan." };
      if (row.forumStatus !== "pending") return { success: false as const, error: "Status saat ini bukan 'Menunggu Persetujuan'." };

      await tx.update(tenantMemberships)
        .set({ forumStatus: "rejected", updatedAt: new Date() })
        .where(eq(tenantMemberships.id, row.id));

      return { success: true as const };
    });

    if (result.success) {
      revalidatePath(`/app/${slug}/members`);
      revalidatePath(`/app/${slug}/members/${memberId}`);
    }
    return result;
  } catch (err) {
    console.error("[rejectForumMembershipAction]", err);
    return { success: false, error: "Gagal menolak keanggotaan." };
  }
}

export async function suspendForumMembershipAction(
  slug: string, memberId: string,
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };
  if (access.tenant.tenantType !== "forum") return { success: false, error: "Bukan tenant forum." };

  try {
    const result = await db.transaction(async (tx) => {
      const row = await loadForumMembershipForUpdate(tx, access.tenant.id, memberId);
      if (!row) return { success: false as const, error: "Anggota forum tidak ditemukan." };
      if (row.forumStatus !== "active") return { success: false as const, error: "Status saat ini bukan 'Aktif'." };

      await tx.update(tenantMemberships)
        .set({ forumStatus: "suspended", updatedAt: new Date() })
        .where(eq(tenantMemberships.id, row.id));

      return { success: true as const };
    });

    if (result.success) {
      revalidatePath(`/app/${slug}/members`);
      revalidatePath(`/app/${slug}/members/${memberId}`);
    }
    return result;
  } catch (err) {
    console.error("[suspendForumMembershipAction]", err);
    return { success: false, error: "Gagal menangguhkan keanggotaan." };
  }
}

export async function reactivateForumMembershipAction(
  slug: string, memberId: string,
): Promise<{ success: boolean; error?: string }> {
  const access = await getTenantAccess(slug);
  if (!access) return { success: false, error: "Akses ditolak." };
  if (!canEdit(access.tenantUser, "anggota")) return { success: false, error: "Akses ditolak." };
  if (access.tenant.tenantType !== "forum") return { success: false, error: "Bukan tenant forum." };

  try {
    const result = await db.transaction(async (tx) => {
      const row = await loadForumMembershipForUpdate(tx, access.tenant.id, memberId);
      if (!row) return { success: false as const, error: "Anggota forum tidak ditemukan." };
      if (row.forumStatus !== "suspended") return { success: false as const, error: "Status saat ini bukan 'Ditangguhkan'." };

      // TIDAK generate ulang membershipNumber — nomor lama dipertahankan (pola sama
      // "member yang sempat suspended lalu aktif lagi TIDAK dapat nomor baru" di joinForumAction).
      await tx.update(tenantMemberships)
        .set({ forumStatus: "active", updatedAt: new Date() })
        .where(eq(tenantMemberships.id, row.id));

      return { success: true as const };
    });

    if (result.success) {
      revalidatePath(`/app/${slug}/members`);
      revalidatePath(`/app/${slug}/members/${memberId}`);
    }
    return result;
  } catch (err) {
    console.error("[reactivateForumMembershipAction]", err);
    return { success: false, error: "Gagal mengaktifkan kembali keanggotaan." };
  }
}

