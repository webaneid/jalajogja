import "server-only";

// Susun file XLSX Export Anggota. PEMANGGIL wajib sudah memeriksa izin atas tenant ini dan menyaring
// daftar kolom (availableExportGroups). Semua baris dibatasi keanggotaan tenant, tanpa pendaftar pending.
import * as XLSX from "xlsx";
import { and, asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  db, decryptPii, members, tenantMemberships, contacts, socialMedias, addresses,
  refProvinces, refRegencies, refDistricts, refVillages, refProfessions, refIkpmCabang,
  memberEducations, memberBusinesses, memberOwnedPesantren, memberProfessionals,
} from "@jalajogja/db";
import { getPendingMembers } from "@/lib/member-pending.server";
import { displayPhone } from "@/lib/phone";
import { resolveForumStatusBadge, type ForumStatus } from "@/lib/forum-status-badge";
import type { ExportGroup, ExportSheet } from "@/lib/member-export-columns";

const GENDER: Record<string, string> = { male: "Laki-laki", female: "Perempuan" };
const DOMICILE: Record<string, string> = { permanent: "Domisili Tetap", temporary: "Domisili Sementara" };
const STATUS: Record<string, string> = { active: "Aktif", inactive: "Tidak Aktif", alumni: "Alumni" };
const WALI: Record<string, string> = {
  gontor: "Wali Santri PM Gontor", alumni: "Wali Santri PM Alumni Gontor", lain: "Wali Santri Pesantren Lain", bukan: "Bukan Wali Santri",
};
const SHEET_NAMES: Record<ExportSheet, string> = {
  anggota: "Anggota", pendidikan: "Pendidikan", usaha: "Usaha", pesantren: "Pesantren", profesional: "Profesional",
};

type Cell = string | number;
type Getters<Row> = Record<string, (row: Row) => unknown>;

// Excel menolak sel di atas 32.767 karakter — tanpa dipotong, satu isian panjang menggagalkan seluruh export
const cell = (value: unknown): Cell => (typeof value === "number" ? value : value == null ? "" : String(value).slice(0, 32767));
const chunks = <T,>(list: T[], size = 500) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
async function inChunks<T>(ids: string[], query: (part: string[]) => Promise<T[]>) {
  const out: T[] = [];
  for (const part of chunks(ids)) out.push(...(await query(part)));
  return out;
}

const region = () => ({
  province: alias(refProvinces, "p"), regency: alias(refRegencies, "r"),
});

export async function buildMemberExport(input: {
  tenantId: string; tenantType: string; slug: string; groups: ExportGroup[]; columns: string[]; cabangId?: string;
}): Promise<{ buffer: Buffer; rowCount: number; columns: string[] }> {
  const { tenantId, tenantType, slug } = input;
  const wanted = new Set(input.columns);
  const sheets = new Map<ExportSheet, { key: string; label: string }[]>();
  for (const group of input.groups) {
    for (const c of group.columns) {
      if (!wanted.has(c.key)) continue;
      sheets.set(group.sheet, [...(sheets.get(group.sheet) ?? []), { key: c.key, label: c.label }]);
    }
  }
  const has = (key: string) => wanted.has(key);

  const pending = new Set((await getPendingMembers(tenantId, tenantType, slug)).map((p) => p.id));
  const { province, regency } = region();
  const rows = (await db
    .select({
      id: members.id, name: members.name, memberNumber: members.memberNumber, nik: members.nik,
      gender: members.gender, birthDate: members.birthDate, birthPlace: members.birthPlaceText,
      graduationYear: members.graduationYear, graduationPeriod: members.graduationPeriod, stambuk: members.stambukNumber,
      waliSantri: members.waliSantri, domicile: members.domicileStatus, account: members.betterAuthUserId,
      profession: refProfessions.name, cabang: refIkpmCabang.nama,
      status: tenantMemberships.status, joinedAt: tenantMemberships.joinedAt, createdAt: tenantMemberships.createdAt,
      forumNumber: tenantMemberships.membershipNumber, forumStatus: tenantMemberships.forumStatus,
      phone: contacts.phone, whatsapp: contacts.whatsapp, email: contacts.email,
      instagram: socialMedias.instagram, facebook: socialMedias.facebook, linkedin: socialMedias.linkedin, website: socialMedias.website,
      address: addresses.detail, postalCode: addresses.postalCode, country: addresses.country,
      village: refVillages.name, district: refDistricts.name, regency: regency.name, province: province.name,
    })
    .from(tenantMemberships)
    .innerJoin(members,       eq(members.id, tenantMemberships.memberId))
    .leftJoin(contacts,       eq(contacts.id, members.contactId))
    .leftJoin(socialMedias,   eq(socialMedias.id, members.socialMediaId))
    .leftJoin(addresses,      eq(addresses.id, members.homeAddressId))
    .leftJoin(province,       eq(province.id, addresses.provinceId))
    .leftJoin(regency,        eq(regency.id, addresses.regencyId))
    .leftJoin(refDistricts,   eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,    eq(refVillages.id, addresses.villageId))
    .leftJoin(refProfessions, eq(refProfessions.id, members.professionId))
    .leftJoin(refIkpmCabang,  eq(refIkpmCabang.id, members.primaryCabangRefId))
    .where(and(eq(tenantMemberships.tenantId, tenantId), input.cabangId ? eq(members.primaryCabangRefId, input.cabangId) : undefined))
    .orderBy(asc(members.name)))
    .filter((r) => !pending.has(r.id));

  const ids = rows.map((r) => r.id);
  const number = new Map(ids.map((id, i) => [id, i + 1]));
  const nameOf = new Map(rows.map((r) => [r.id, r.name]));

  const getters: Getters<(typeof rows)[number]> = {
    nomorForum: (r) => r.forumNumber, nomorIkpm: (r) => r.memberNumber, nama: (r) => r.name,
    nik: (r) => (has("nik") ? decryptPii(r.nik) : null),
    gender: (r) => r.gender && GENDER[r.gender], tanggalLahir: (r) => r.birthDate, tempatLahir: (r) => r.birthPlace,
    alumni: (r) => r.graduationYear, periode1999: (r) => r.graduationPeriod, stambuk: (r) => r.stambuk,
    profesi: (r) => r.profession, cabang: (r) => r.cabang, waliSantri: (r) => r.waliSantri && WALI[r.waliSantri],
    domisili: (r) => r.domicile && DOMICILE[r.domicile], // Forum: status sebenarnya ada di forumStatus (ditangguhkan/ditolak tidak boleh tertulis "Aktif")
    status: (r) => (tenantType === "forum" && r.forumStatus
      ? resolveForumStatusBadge(r.forumStatus as ForumStatus, !!r.account)?.label
      : STATUS[r.status]),
    bergabung: (r) => r.joinedAt ?? r.createdAt?.toISOString().slice(0, 10), klaim: (r) => (r.account ? "Sudah" : "Belum"),
    hp: (r) => displayPhone(r.phone), whatsapp: (r) => displayPhone(r.whatsapp), email: (r) => r.email,
    instagram: (r) => r.instagram, facebook: (r) => r.facebook, linkedin: (r) => r.linkedin, website: (r) => r.website,
    alamat: (r) => r.address, desa: (r) => r.village, kecamatan: (r) => r.district, kabupaten: (r) => r.regency,
    provinsi: (r) => r.province, kodePos: (r) => r.postalCode, negara: (r) => r.country,
  };

  const book = XLSX.utils.book_new();
  // "No" menghubungkan sheet tambahan dengan sheet Anggota
  function addSheet<Row>(sheet: ExportSheet, list: { memberId: string; row: Row }[], get: Getters<Row>) {
    const columns = sheets.get(sheet) ?? [];
    const withName = sheet !== "anggota" && has("nama");
    const header = ["No", ...(withName ? ["Nama"] : []), ...columns.map((c) => c.label)];
    const body = list.map(({ memberId, row }) => [
      number.get(memberId) ?? "", ...(withName ? [nameOf.get(memberId) ?? ""] : []), ...columns.map((c) => cell(get[c.key]?.(row))),
    ]);
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([header, ...body]), SHEET_NAMES[sheet]);
  }
  const byNumber = <T extends { memberId: string }>(list: T[]) =>
    list.sort((a, b) => number.get(a.memberId)! - number.get(b.memberId)!).map((row) => ({ memberId: row.memberId, row }));

  addSheet("anggota", rows.map((row) => ({ memberId: row.id, row })), getters);

  if (sheets.has("pendidikan")) {
    const list = await inChunks(ids, (part) => db.select().from(memberEducations).where(inArray(memberEducations.memberId, part)));
    addSheet("pendidikan", byNumber(list), {
      eduJenjang: (r) => r.level, eduLembaga: (r) => r.institutionName, eduJurusan: (r) => r.major,
      eduMasuk: (r) => r.startYear, eduLulus: (r) => r.endYear, eduKampus: (r) => r.gontorCampus,
    });
  }
  if (sheets.has("usaha")) {
    const { province: p, regency: k } = region();
    const list = await inChunks(ids, (part) => db
      .select({ b: memberBusinesses, address: addresses.detail, regency: k.name, province: p.name, phone: contacts.phone, whatsapp: contacts.whatsapp })
      .from(memberBusinesses)
      .leftJoin(addresses, eq(addresses.id, memberBusinesses.addressId))
      .leftJoin(p, eq(p.id, addresses.provinceId))
      .leftJoin(k, eq(k.id, addresses.regencyId))
      .leftJoin(contacts, eq(contacts.id, memberBusinesses.contactId))
      .where(inArray(memberBusinesses.memberId, part)));
    addSheet("usaha", byNumber(list.filter((r) => r.b.isActive).map((r) => ({ ...r, memberId: r.b.memberId }))), {
      bizNama: (r) => r.b.name, bizMerk: (r) => r.b.brand, bizDeskripsi: (r) => r.b.description, bizKategori: (r) => r.b.category,
      bizSektor: (r) => r.b.sector, bizBidang: (r) => r.b.businessFields.join(", "), bizHukum: (r) => r.b.legality,
      bizPosisi: (r) => r.b.position, bizKaryawan: (r) => r.b.employees, bizCabang: (r) => r.b.branches, bizOmzet: (r) => r.b.revenue,
      bizAlamat: (r) => r.address, bizKabupaten: (r) => r.regency, bizProvinsi: (r) => r.province,
      bizTelepon: (r) => displayPhone(r.phone), bizWhatsapp: (r) => displayPhone(r.whatsapp),
    });
  }
  if (sheets.has("pesantren")) {
    const { province: p, regency: k } = region();
    const list = await inChunks(ids, (part) => db
      .select({ s: memberOwnedPesantren, regency: k.name, province: p.name })
      .from(memberOwnedPesantren)
      .leftJoin(addresses, eq(addresses.id, memberOwnedPesantren.addressId))
      .leftJoin(p, eq(p.id, addresses.provinceId))
      .leftJoin(k, eq(k.id, addresses.regencyId))
      .where(inArray(memberOwnedPesantren.memberId, part)));
    addSheet("pesantren", byNumber(list.map((r) => ({ ...r, memberId: r.s.memberId }))), {
      psnNama: (r) => r.s.name, psnTahun: (r) => r.s.tahunBerdiri, psnKurikulum: (r) => r.s.kurikulum,
      psnModel: (r) => r.s.modelPendidikan, psnPutra: (r) => r.s.santriPutra, psnPutri: (r) => r.s.santriPutri,
      psnKabupaten: (r) => r.regency, psnProvinsi: (r) => r.province,
    });
  }
  if (sheets.has("profesional")) {
    const list = await inChunks(ids, (part) => db.select().from(memberProfessionals).where(inArray(memberProfessionals.memberId, part)));
    addSheet("profesional", byNumber(list.filter((r) => r.isActive)), {
      proKategori: (r) => r.professionCategory, proJenis: (r) => r.professionType, proSpesialisasi: (r) => r.specialization,
      proInstansi: (r) => r.institution, proJabatan: (r) => r.position, proStatusKerja: (r) => r.employmentType,
    });
  }

  return {
    buffer: XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer,
    rowCount: rows.length,
    columns: [...sheets.values()].flat().map((c) => c.key),
  };
}
