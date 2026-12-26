import "server-only";
// Pemuat data ekosistem anggota — satu sumber untuk GET /api/akun/* dan halaman admin.
// Pemanggil WAJIB sudah membuktikan memberId milik sesi (anggota) atau tenant (admin).
import { eq } from "drizzle-orm";
import {
  db, members, memberBusinesses, memberEducations, memberOwnedPesantren, contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages, createTenantDb, getSettings, decryptPii,
} from "@jalajogja/db";

export function loadBusinesses(memberId: string) {
  return db
    .select({
      id:                 memberBusinesses.id,
      name:               memberBusinesses.name,
      brand:              memberBusinesses.brand,
      description:        memberBusinesses.description,
      category:           memberBusinesses.category,
      sector:             memberBusinesses.sector,
      businessFields:     memberBusinesses.businessFields,
      offeredTags:        memberBusinesses.offeredTags,
      neededTags:         memberBusinesses.neededTags,
      legality:           memberBusinesses.legality,
      position:           memberBusinesses.position,
      employees:          memberBusinesses.employees,
      branches:           memberBusinesses.branches,
      revenue:            memberBusinesses.revenue,
      coverUrl:           memberBusinesses.coverUrl,
      logoUrl:            memberBusinesses.logoUrl,
      contactId:          memberBusinesses.contactId,
      addressId:          memberBusinesses.addressId,
      socialMediaId:      memberBusinesses.socialMediaId,
      phone:              contacts.phone,
      whatsapp:           contacts.whatsapp,
      email:              contacts.email,
      isPhonePublic:      contacts.isPhonePublic,
      isWhatsappPublic:   contacts.isWhatsappPublic,
      addressCountry:     addresses.country,
      addressProvinceId:  addresses.provinceId,
      addressRegencyId:   addresses.regencyId,
      addressDistrictId:  addresses.districtId,
      addressVillageId:   addresses.villageId,
      addressProvinceName: refProvinces.name,
      addressRegencyName:  refRegencies.name,
      addressDistrictName: refDistricts.name,
      addressVillageName:  refVillages.name,
      addressDetail:      addresses.detail,
      addressPostalCode:  addresses.postalCode,
      latitude: addresses.latitude,
      longitude: addresses.longitude,
      showMap: memberBusinesses.showMap,
      instagram:          socialMedias.instagram,
      facebook:           socialMedias.facebook,
      linkedin:           socialMedias.linkedin,
      twitter:            socialMedias.twitter,
      youtube:            socialMedias.youtube,
      tiktok:             socialMedias.tiktok,
      website:            socialMedias.website,
    })
    .from(memberBusinesses)
    .leftJoin(contacts,     eq(contacts.id, memberBusinesses.contactId))
    .leftJoin(addresses,    eq(addresses.id, memberBusinesses.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberBusinesses.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id, addresses.villageId))
    .where(eq(memberBusinesses.memberId, memberId));
}

export function loadPesantren(memberId: string) {
  return db
    .select({
      id:           memberOwnedPesantren.id,
      name:         memberOwnedPesantren.name,
      tahunBerdiri: memberOwnedPesantren.tahunBerdiri,
      luasArea:     memberOwnedPesantren.luasArea,
      namaPimpinan: memberOwnedPesantren.namaPimpinan,
      hpPimpinan:   memberOwnedPesantren.hpPimpinan,
      kurikulum:       memberOwnedPesantren.kurikulum,
      jenisPondok:     memberOwnedPesantren.jenisPondok,
      modelPendidikan: memberOwnedPesantren.modelPendidikan,
      kategoriSantri:  memberOwnedPesantren.kategoriSantri,
      santriPutra:  memberOwnedPesantren.santriPutra,
      santriPutri:  memberOwnedPesantren.santriPutri,
      asatidz:      memberOwnedPesantren.asatidz,
      asatidzah:    memberOwnedPesantren.asatidzah,
      offeredTags:  memberOwnedPesantren.offeredTags,
      neededTags:   memberOwnedPesantren.neededTags,
      coverUrl:     memberOwnedPesantren.coverUrl,
      // Kontak
      phone:            contacts.phone,
      whatsapp:         contacts.whatsapp,
      email:            contacts.email,
      isPhonePublic:    contacts.isPhonePublic,
      isWhatsappPublic: contacts.isWhatsappPublic,
      // Alamat
      addressCountry:    addresses.country,
      addressProvinceId: addresses.provinceId,
      addressRegencyId:  addresses.regencyId,
      addressDistrictId: addresses.districtId,
      addressVillageId:  addresses.villageId,
      addressDetail:     addresses.detail,
      addressPostalCode: addresses.postalCode,
      latitude: addresses.latitude,
      longitude: addresses.longitude,
      showMap: memberOwnedPesantren.showMap,
      // Nama wilayah (resolved dari ref tables)
      addressProvinceName: refProvinces.name,
      addressRegencyName:  refRegencies.name,
      addressDistrictName: refDistricts.name,
      addressVillageName:  refVillages.name,
      // Sosmed
      instagram: socialMedias.instagram,
      facebook:  socialMedias.facebook,
      linkedin:  socialMedias.linkedin,
      twitter:   socialMedias.twitter,
      youtube:   socialMedias.youtube,
      tiktok:    socialMedias.tiktok,
      website:   socialMedias.website,
    })
    .from(memberOwnedPesantren)
    .leftJoin(contacts,    eq(contacts.id,    memberOwnedPesantren.contactId))
    .leftJoin(addresses,   eq(addresses.id,   memberOwnedPesantren.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberOwnedPesantren.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id,  addresses.villageId))
    .where(eq(memberOwnedPesantren.memberId, memberId));
}

/** Identitas, kontak, alamat, dan sosial media — bentuk yang sama untuk /akun dan admin. */
export async function loadMemberData(memberId: string, slug?: string | null) {
  const member = (await db.query.members.findFirst({ where: eq(members.id, memberId) }))!;
  // Pre-fill provinsi dari setting tenant jika member belum punya alamat
  let tenantProvinceId: number | null = null;
  if (slug && !member.homeAddressId) {
    try {
      const tenantClient = createTenantDb(slug);
      const settings     = await getSettings(tenantClient, "contact");
      const addr         = settings.contact_address as { provinceId?: number } | undefined;
      tenantProvinceId   = addr?.provinceId ?? null;
    } catch { /* tenant tidak ditemukan — abaikan */ }
  }

  // Fetch contact
  let contact: {
    phone: string | null; whatsapp: string | null; email: string | null;
    isPhonePublic: boolean; isWhatsappPublic: boolean; isEmailPublic: boolean;
  } | null = null;
  if (member.contactId) {
    const [c] = await db
      .select({
        phone:            contacts.phone,
        whatsapp:         contacts.whatsapp,
        email:            contacts.email,
        isPhonePublic:    contacts.isPhonePublic,
        isWhatsappPublic: contacts.isWhatsappPublic,
        isEmailPublic:    contacts.isEmailPublic,
      })
      .from(contacts)
      .where(eq(contacts.id, member.contactId))
      .limit(1);
    contact = c ?? null;
  }

  // Fetch address
  let address: {
    detail: string | null; country: string | null;
    provinceId: number | null; regencyId: number | null;
    districtId: number | null; villageId: number | null;
    postalCode: string | null;
  } | null = null;
  if (member.homeAddressId) {
    const [a] = await db
      .select({
        detail:     addresses.detail,
        country:    addresses.country,
        provinceId: addresses.provinceId,
        regencyId:  addresses.regencyId,
        districtId: addresses.districtId,
        villageId:  addresses.villageId,
        postalCode: addresses.postalCode,
      })
      .from(addresses)
      .where(eq(addresses.id, member.homeAddressId))
      .limit(1);
    address = a ?? null;
  }

  // Fetch social media
  let social: {
    instagram: string | null; facebook: string | null; linkedin: string | null;
    twitter: string | null; youtube: string | null; tiktok: string | null; website: string | null;
  } | null = null;
  if (member.socialMediaId) {
    const [s] = await db
      .select({
        instagram: socialMedias.instagram,
        facebook:  socialMedias.facebook,
        linkedin:  socialMedias.linkedin,
        twitter:   socialMedias.twitter,
        youtube:   socialMedias.youtube,
        tiktok:    socialMedias.tiktok,
        website:   socialMedias.website,
      })
      .from(socialMedias)
      .where(eq(socialMedias.id, member.socialMediaId))
      .limit(1);
    social = s ?? null;
  }

  return {
    // Identitas
    id:            member.id,
    name:          member.name,
    nik:           decryptPii(member.nik),
    stambukNumber: member.stambukNumber,
    gender:        member.gender,
    birthDate:     member.birthDate,
    birthRegencyId:   member.birthRegencyId,
    birthRegencyName: member.birthRegencyId
      ? await db.select({ name: refRegencies.name })
          .from(refRegencies)
          .where(eq(refRegencies.id, member.birthRegencyId))
          .limit(1)
          .then(r => r[0]?.name ?? null)
      : null,
    birthPlaceText: member.birthPlaceText,
    graduationYear: member.graduationYear,
    professionId:  member.professionId,
    memberNumber:  member.memberNumber,
    graduationPeriod: member.graduationPeriod ?? null,
    waliSantri:         member.waliSantri ?? null,
    photoUrl:           member.photoUrl ?? null,
    domicileStatus:     member.domicileStatus,
    primaryCabangRefId: member.primaryCabangRefId ?? null,
    // Kontak
    contact,
    // Alamat
    address,
    // Sosial media
    social,
    // Hint dari tenant — hanya terisi jika member belum punya alamat sendiri
    tenantProvinceId,
  };
}

export function loadEducations(memberId: string) {
  return db
    .select({
      id:              memberEducations.id,
      level:           memberEducations.level,
      institutionName: memberEducations.institutionName,
      major:           memberEducations.major,
      startYear:       memberEducations.startYear,
      endYear:         memberEducations.endYear,
      isGontor:        memberEducations.isGontor,
      gontorCampus:    memberEducations.gontorCampus,
    })
    .from(memberEducations)
    .where(eq(memberEducations.memberId, memberId))
    .orderBy(memberEducations.startYear);
}
