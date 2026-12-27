import "server-only";
// Data penerima surat diambil dari database (anggota atau kontak), bukan diketik di surat.
// Setelah penerima tanda tangan, data yang ia setujui dibekukan di `letter_consents.data`.

import { and, eq, inArray, isNotNull } from "drizzle-orm";
import {
  addresses, contacts, createTenantDb, db, decryptPii, members, refDistricts, refProvinces, refRegencies, refVillages,
  tenantMemberships, tenants,
} from "@jalajogja/db";
import { isUuid } from "./address-book";
import { recipientDataFromMergeFields } from "./letter-content.server";

type Tenant = ReturnType<typeof createTenantDb>;

/** Anggota milik tenant ini saja (public.members lintas tenant). */
export async function tenantMemberNames(slug: string, ids: string[]): Promise<Map<string, string>> {
  const valid = ids.filter(isUuid);
  if (!valid.length) return new Map();
  const rows = await db.select({ id: members.id, name: members.name }).from(members)
    .innerJoin(tenantMemberships, eq(tenantMemberships.memberId, members.id))
    .innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
    .where(and(eq(tenants.slug, slug), inArray(members.id, valid)));
  return new Map(rows.map((r) => [r.id, r.name]));
}

type Addr = { detail: string | null; provinceId: number | null; regencyId: number | null; districtId: number | null; villageId: number | null };

/** Alamat lengkap: jalan, desa, kecamatan, kabupaten/kota, provinsi. */
async function fullAddress(a: Addr | undefined): Promise<string> {
  if (!a) return "";
  const name = async (t: typeof refVillages | typeof refDistricts | typeof refRegencies | typeof refProvinces, id: number | null) =>
    id ? (await db.select({ n: t.name }).from(t).where(eq(t.id, id)).limit(1))[0]?.n ?? "" : "";
  const [village, district, regency, province] = await Promise.all([
    name(refVillages, a.villageId), name(refDistricts, a.districtId), name(refRegencies, a.regencyId), name(refProvinces, a.provinceId),
  ]);
  return [a.detail?.trim(), village, district && `Kec. ${district}`, regency, province].filter(Boolean).join(", ");
}

const dateId = (iso: string | null) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";

export async function recipientData(slug: string, tenant: Tenant, letter: { id: string; recipient: string; mergeFields: unknown }) {
  const { db: tdb, schema } = tenant;
  const base = { ...recipientDataFromMergeFields(letter.mergeFields), name: letter.recipient, alumni: "", stambuk: "", birth_place: "", birth_date: "", gender: "" };

  // Sudah ditandatangani penerima → pakai data yang ia setujui
  const [signed] = await tdb.select({ data: schema.letterConsents.data }).from(schema.letterConsents)
    .where(and(eq(schema.letterConsents.letterId, letter.id), isNotNull(schema.letterConsents.answeredAt))).limit(1)
    .catch(() => []);   // migration 0119 belum jalan
  if (signed?.data) {
    const d = signed.data as Record<string, string>;
    return { ...base, ...d, nik: decryptPii(d.nik) ?? d.nik ?? "", vars: base.vars };
  }

  const mf = (letter.mergeFields ?? {}) as Record<string, string>;
  const [type, id] = (mf["recipient.ref"] ?? mf["recipient_ref"] ?? "").split(":");
  if (!id || !isUuid(id)) return base;

  if (type === "member") {
    if (!(await tenantMemberNames(slug, [id])).has(id)) return base;
    const [m] = await db.select({
      name: members.name, number: members.memberNumber, local: tenantMemberships.membershipNumber, stambuk: members.stambukNumber,
      nik: members.nik, year: members.graduationYear, birthDate: members.birthDate, birthText: members.birthPlaceText,
      birthRegency: members.birthRegencyId, gender: members.gender,
      phone: contacts.phone, wa: contacts.whatsapp, email: contacts.email,
      detail: addresses.detail, provinceId: addresses.provinceId, regencyId: addresses.regencyId,
      districtId: addresses.districtId, villageId: addresses.villageId,
    }).from(members)
      .innerJoin(tenantMemberships, eq(tenantMemberships.memberId, members.id))
      .innerJoin(tenants, and(eq(tenants.id, tenantMemberships.tenantId), eq(tenants.slug, slug)))
      .leftJoin(contacts, eq(contacts.id, members.contactId))
      .leftJoin(addresses, eq(addresses.id, members.homeAddressId))
      .where(eq(members.id, id)).limit(1);
    if (!m) return base;
    const [birth] = m.birthRegency ? await db.select({ n: refRegencies.name }).from(refRegencies).where(eq(refRegencies.id, m.birthRegency)).limit(1) : [];
    return {
      ...base, name: m.name,
      number: m.local || m.number || "", stambuk: m.stambuk ?? "", nik: decryptPii(m.nik) ?? "",
      alumni: m.year ? String(m.year) : "", birth_place: birth?.n ?? m.birthText ?? "", birth_date: dateId(m.birthDate),
      gender: m.gender === "male" ? "Laki-laki" : m.gender === "female" ? "Perempuan" : "",
      phone: m.wa || m.phone || "", email: m.email ?? "", address: (await fullAddress(m)) || base.address,
    };
  }

  const c = schema.letterContacts;
  const [k] = await tdb.select().from(c).where(eq(c.id, id)).limit(1);
  if (!k) return base;
  return {
    ...base, name: k.name, title: k.title ?? base.title, organization: k.organization ?? base.organization,
    phone: k.phone ?? "", email: k.email ?? "",
    address: (await fullAddress({ detail: k.addressDetail, provinceId: k.provinceId, regencyId: k.regencyId, districtId: k.districtId, villageId: k.villageId })) || base.address,
  };
}
