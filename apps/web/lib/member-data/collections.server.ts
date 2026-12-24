import "server-only";

// Simpan koleksi milik anggota (usaha, pesantren, profesional, pendidikan) per entri.
// Dipakai admin DAN /api/akun/* — docs/arsitektur-anggota-upgrade.md § 8.
// PEMANGGIL wajib sudah memastikan hak atas memberId (izin admin / sesi pemilik).

import { eq, inArray, sql } from "drizzle-orm";
import {
  db, members, contacts, addresses, socialMedias,
  memberBusinesses, memberOwnedPesantren, memberProfessionals, memberEducations,
} from "@jalajogja/db";
import { normalizePhone } from "@/lib/phone";
import { normalizeBusinessSector } from "@/lib/business-sectors";
import { safeLinkInput } from "@/lib/safe-url";
import { canonicalizeTerms } from "@/lib/ecosystem-terms.server";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type Contactish = {
  phone?: string | null; whatsapp?: string | null; email?: string | null;
  isPhonePublic?: boolean; isWhatsappPublic?: boolean; isEmailPublic?: boolean;
};
type Addressish = {
  addressCountry?: string | null; addressProvinceId?: number | null; addressRegencyId?: number | null;
  addressDistrictId?: number | null; addressVillageId?: number | null;
  addressDetail?: string | null; addressPostalCode?: string | null;
  // Pin peta: undefined = tidak diubah, null = dihapus
  latitude?: number | null; longitude?: number | null;
};
type Socialish = {
  instagram?: string | null; facebook?: string | null; linkedin?: string | null; twitter?: string | null;
  youtube?: string | null; tiktok?: string | null; website?: string | null;
};
type Entry = { id?: string | null };

export type BusinessInput = Entry & Contactish & Addressish & Socialish & {
  name?: string; brand?: string; description?: string; category?: string; sector?: string;
  businessFields?: string[]; offeredTags?: string[]; neededTags?: string[]; legality?: string; position?: string;
  employees?: string; branches?: string; revenue?: string; coverUrl?: string; logoUrl?: string; showMap?: boolean;
};
export type PesantrenInput = Entry & Contactish & Addressish & Socialish & {
  name?: string; tahunBerdiri?: number | null; luasArea?: string; namaPimpinan?: string; hpPimpinan?: string;
  kurikulum?: string; jenisPondok?: string; modelPendidikan?: string; kategoriSantri?: string;
  santriPutra?: number | null; santriPutri?: number | null; asatidz?: number | null; asatidzah?: number | null;
  offeredTags?: string[]; neededTags?: string[]; coverUrl?: string; showMap?: boolean;
};
export type ProfessionalInput = Entry & Contactish & Addressish & Socialish & {
  title?: string; professionCategory?: string; professionType?: string; specialization?: string;
  description?: string; offeredTags?: string[]; neededTags?: string[]; licenseType?: string;
  licenseNumber?: string; employmentType?: string; institution?: string; startYear?: number; coverUrl?: string;
};
export type EducationInput = Entry & {
  level: string; institutionName?: string; major?: string | null; startYear?: number | null;
  endYear?: number | null; isGontor: boolean; gontorCampus?: string | null;
};

const text = (v: string | null | undefined) => v?.trim() || null;

// ─── Baris pembantu: ubah di tempat; isian kosong mengosongkan, bukan meninggalkan nilai lama ──

async function saveContact(tx: Tx, id: string | null, e: Contactish): Promise<string | null> {
  const values = { phone: normalizePhone(e.phone), whatsapp: normalizePhone(e.whatsapp), email: text(e.email)?.toLowerCase() ?? null };
  // Flag publik = pilihan privasi pemilik: hanya berubah bila dikirim
  const flags = {
    ...(typeof e.isPhonePublic    === "boolean" && { isPhonePublic: e.isPhonePublic }),
    ...(typeof e.isWhatsappPublic === "boolean" && { isWhatsappPublic: e.isWhatsappPublic }),
    ...(typeof e.isEmailPublic    === "boolean" && { isEmailPublic: e.isEmailPublic }),
  };
  if (id) {
    await tx.update(contacts).set({ ...values, ...flags, updatedAt: new Date() }).where(eq(contacts.id, id));
    return id;
  }
  if (!Object.values(values).some(Boolean)) return null;
  const [row] = await tx.insert(contacts).values({ ...values, ...flags }).returning({ id: contacts.id });
  return row.id;
}

/** Koordinat tak sah dianggap "tidak dikirim": pin lama tidak boleh rusak karena input buruk. */
function pinValues(e: Addressish): { latitude?: number | null; longitude?: number | null } {
  if (e.latitude === null && e.longitude === null) return { latitude: null, longitude: null };
  const ok = (v: unknown, max: number): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;
  if (!ok(e.latitude, 90) || !ok(e.longitude, 180)) return {};
  return { latitude: Number(e.latitude.toFixed(6)), longitude: Number(e.longitude.toFixed(6)) };
}

/** Pin yang dikirim beda dari yang tersimpan? Dipanggil SEBELUM alamat diubah. */
async function pinMoved(tx: Tx, addressId: string | null, e: Addressish): Promise<boolean> {
  const next = pinValues(e);
  if (next.latitude === undefined || !addressId) return false;
  const [old] = await tx.select({ lat: addresses.latitude, lng: addresses.longitude })
    .from(addresses).where(eq(addresses.id, addressId)).limit(1);
  return (old?.lat ?? null) !== next.latitude || (old?.lng ?? null) !== (next.longitude ?? null);
}

/** Saklar "tampilkan peta": hanya diubah bila dikirim; pin dihapus → ikut mati. */
function showMapValue(e: Addressish & { showMap?: boolean }): { showMap?: boolean } {
  if (e.latitude === null) return { showMap: false };
  return typeof e.showMap === "boolean" ? { showMap: e.showMap } : {};
}

async function saveAddress(tx: Tx, id: string | null, e: Addressish, label: "usaha" | "profesional"): Promise<string | null> {
  const country = text(e.addressCountry);
  const values = {
    country,
    provinceId: country ? null : (e.addressProvinceId ?? null),
    regencyId:  country ? null : (e.addressRegencyId  ?? null),
    districtId: country ? null : (e.addressDistrictId ?? null),
    villageId:  country ? null : (e.addressVillageId  ?? null),
    detail:     text(e.addressDetail),
    postalCode: text(e.addressPostalCode),
    ...pinValues(e),
  };
  if (id) {
    await tx.update(addresses).set({ ...values, updatedAt: new Date() }).where(eq(addresses.id, id));
    return id;
  }
  if (!Object.values(values).some(Boolean)) return null;
  const [row] = await tx.insert(addresses).values({ label, ...values }).returning({ id: addresses.id });
  return row.id;
}

async function saveSocial(tx: Tx, id: string | null, e: Socialish): Promise<string | null> {
  const values = {
    instagram: safeLinkInput(e.instagram), facebook: safeLinkInput(e.facebook), linkedin: safeLinkInput(e.linkedin), twitter: safeLinkInput(e.twitter),
    youtube: safeLinkInput(e.youtube), tiktok: safeLinkInput(e.tiktok), website: safeLinkInput(e.website),
  };
  if (id) {
    await tx.update(socialMedias).set({ ...values, updatedAt: new Date() }).where(eq(socialMedias.id, id));
    return id;
  }
  if (!Object.values(values).some(Boolean)) return null;
  const [row] = await tx.insert(socialMedias).values(values).returning({ id: socialMedias.id });
  return row.id;
}

/** Tawaran & kebutuhan selalu lewat kamus istilah. */
async function withTerms<E extends { offeredTags?: string[]; neededTags?: string[] }>(entries: E[]): Promise<E[]> {
  const out: E[] = [];
  for (const e of entries) {
    out.push({ ...e, offeredTags: await canonicalizeTerms(e.offeredTags), neededTags: await canonicalizeTerms(e.neededTags) });
  }
  return out;
}

// ─── Inti: cocokkan per ID ───────────────────────────────────────────────────

type LinkedTable = typeof memberBusinesses | typeof memberOwnedPesantren | typeof memberProfessionals;

/**
 * Hasil sejajar dengan `entries`: id tersimpan, atau null bila entri baru ditolak karena tidak lengkap.
 * Entri lama yang tidak lengkap dibiarkan apa adanya (tidak diubah, tidak dihapus).
 */
async function syncLinked<E extends Entry>(
  table: LinkedTable,
  label: "usaha" | "profesional",
  memberId: string,
  entries: E[],
  isValid: (e: E) => boolean,
  columns: (e: E) => Record<string, unknown>,
): Promise<(string | null)[]> {
  return db.transaction(async (tx) => {
    // Kunci baris anggota: dua penyimpanan bersamaan tidak boleh saling menghapus
    await tx.execute(sql`SELECT id FROM ${members} WHERE id = ${memberId} FOR UPDATE`);
    const rows = await tx
      .select({ id: table.id, contactId: table.contactId, addressId: table.addressId, socialMediaId: table.socialMediaId })
      .from(table)
      .where(eq(table.memberId, memberId));
    const existing = new Map(rows.map((r) => [r.id, r]));
    const keep = new Set<string>();
    const ids: (string | null)[] = [];

    for (const e of entries) {
      // Hanya id milik anggota ini yang dikenali
      const old = e.id && !keep.has(e.id) ? existing.get(e.id) : undefined;
      if (old) keep.add(old.id);
      if (!isValid(e)) { ids.push(old?.id ?? null); continue; }
      const moved = !!(e as { hideMapIfMoved?: boolean }).hideMapIfMoved
        && (await pinMoved(tx, old?.addressId ?? null, e as Addressish));

      const values = {
        ...columns(e),
        contactId:     await saveContact(tx, old?.contactId ?? null, e as Contactish),
        addressId:     await saveAddress(tx, old?.addressId ?? null, e as Addressish, label),
        socialMediaId: await saveSocial(tx, old?.socialMediaId ?? null, e as Socialish),
        ...(moved ? { showMap: false } : {}),
      };
      if (old) {
        await tx.update(table).set({ ...values, updatedAt: new Date() } as never).where(eq(table.id, old.id));
        ids.push(old.id);
      } else {
        const [row] = await tx.insert(table).values({ ...values, memberId } as never).returning({ id: table.id });
        ids.push(row.id);
      }
    }

    const removed = rows.filter((r) => !keep.has(r.id)).map((r) => r.id);
    if (removed.length) await tx.delete(table).where(inArray(table.id, removed));
    return ids;
  });
}

export async function saveBusinesses(memberId: string, input: BusinessInput[]) {
  const entries = await withTerms(input);
  const sector = (e: BusinessInput) => normalizeBusinessSector(e.sector ?? "") ?? e.sector ?? "";
  return syncLinked(
    memberBusinesses, "usaha", memberId, entries,
    (e) => !!(e.name?.trim() && e.category?.trim() && sector(e).trim()),
    (e) => ({
      name: e.name!.trim(), brand: text(e.brand), description: text(e.description),
      category: e.category, sector: sector(e),
      businessFields: e.businessFields ?? [], offeredTags: e.offeredTags ?? [], neededTags: e.neededTags ?? [],
      legality: e.legality || null, position: e.position || null, employees: e.employees || null,
      branches: e.branches || null, revenue: e.revenue || null,
      coverUrl: safeLinkInput(e.coverUrl), logoUrl: safeLinkInput(e.logoUrl),
      ...showMapValue(e),
    }),
  );
}

export async function savePesantren(memberId: string, input: PesantrenInput[]) {
  const entries = await withTerms(input);
  return syncLinked(
    memberOwnedPesantren, "usaha", memberId, entries,
    (e) => !!e.name?.trim(),
    (e) => ({
      name: e.name!.trim(), tahunBerdiri: e.tahunBerdiri ?? null, luasArea: text(e.luasArea),
      namaPimpinan: text(e.namaPimpinan), hpPimpinan: normalizePhone(e.hpPimpinan),
      kurikulum: e.kurikulum || null, jenisPondok: e.jenisPondok || null,
      modelPendidikan: e.modelPendidikan || null, kategoriSantri: e.kategoriSantri || null,
      santriPutra: e.santriPutra ?? null, santriPutri: e.santriPutri ?? null,
      asatidz: e.asatidz ?? null, asatidzah: e.asatidzah ?? null,
      offeredTags: e.offeredTags ?? [], neededTags: e.neededTags ?? [], coverUrl: safeLinkInput(e.coverUrl),
      ...showMapValue(e),
    }),
  );
}

export async function saveProfessionals(memberId: string, input: ProfessionalInput[]) {
  const entries = await withTerms(input);
  return syncLinked(
    memberProfessionals, "profesional", memberId, entries,
    (e) => !!(e.professionType?.trim() && e.professionCategory && e.description?.trim() && e.startYear && (e.whatsapp?.trim() || e.phone?.trim())),
    (e) => ({
      title: text(e.title), professionCategory: e.professionCategory, professionType: e.professionType!.trim(),
      specialization: text(e.specialization), description: text(e.description),
      offeredTags: e.offeredTags ?? [], neededTags: e.neededTags ?? [],
      licenseType: text(e.licenseType), licenseNumber: text(e.licenseNumber),
      employmentType: e.employmentType || null, institution: text(e.institution),
      startYear: e.startYear ?? null, coverUrl: safeLinkInput(e.coverUrl),
    }),
  );
}

export async function saveEducations(memberId: string, entries: EducationInput[]): Promise<(string | null)[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM ${members} WHERE id = ${memberId} FOR UPDATE`);
    const rows = await tx
      .select({ id: memberEducations.id, institutionName: memberEducations.institutionName })
      .from(memberEducations)
      .where(eq(memberEducations.memberId, memberId));
    const existing = new Map(rows.map((r) => [r.id, r]));
    const keep = new Set<string>();
    const ids: (string | null)[] = [];

    for (const e of entries) {
      const old = e.id && !keep.has(e.id) ? existing.get(e.id) : undefined;
      if (old) keep.add(old.id);
      const institutionName = e.institutionName?.trim();
      if (!institutionName) { ids.push(old?.id ?? null); continue; }

      const values = {
        level: e.level as typeof memberEducations.$inferInsert["level"],
        institutionName,
        major: text(e.major), startYear: e.startYear ?? null, endYear: e.endYear ?? null,
        isGontor: e.isGontor,
        gontorCampus: (e.isGontor ? (e.gontorCampus || null) : null) as typeof memberEducations.$inferInsert["gontorCampus"],
      };
      if (old) {
        // Tautan ke direktori pesantren dipertahankan selama nama institusinya sama
        await tx.update(memberEducations)
          .set({ ...values, ...(old.institutionName !== institutionName && { pesantrenId: null }) })
          .where(eq(memberEducations.id, old.id));
        ids.push(old.id);
      } else {
        const [row] = await tx.insert(memberEducations).values({ ...values, memberId }).returning({ id: memberEducations.id });
        ids.push(row.id);
      }
    }

    const removed = rows.filter((r) => !keep.has(r.id)).map((r) => r.id);
    if (removed.length) await tx.delete(memberEducations).where(inArray(memberEducations.id, removed));
    return ids;
  });
}
