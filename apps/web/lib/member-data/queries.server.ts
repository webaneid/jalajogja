import "server-only";

// Baca koleksi anggota — dipakai halaman admin dan /api/akun/*.
// PEMANGGIL wajib sudah memastikan hak atas memberId.
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  db, memberOwnedPesantren, memberProfessionals, contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages,
} from "@jalajogja/db";

export async function getPesantrenRows(memberId: string) {
  const pesContacts    = alias(contacts,     "pes_contact");
  const pesAddresses   = alias(addresses,    "pes_address");
  const pesSocialMedias = alias(socialMedias, "pes_social");
  const pesRegencies   = alias(refRegencies, "pes_regency");
  const pesProvinces   = alias(refProvinces, "pes_province");
  const pesDistricts   = alias(refDistricts, "pes_district");
  return db
    .select({
      id:            memberOwnedPesantren.id,
      name:          memberOwnedPesantren.name,
      tahunBerdiri:  memberOwnedPesantren.tahunBerdiri,
      luasArea:      memberOwnedPesantren.luasArea,
      namaPimpinan:  memberOwnedPesantren.namaPimpinan,
      hpPimpinan:    memberOwnedPesantren.hpPimpinan,
      kurikulum:     memberOwnedPesantren.kurikulum,
      jenisPondok:   memberOwnedPesantren.jenisPondok,
      modelPendidikan: memberOwnedPesantren.modelPendidikan,
      kategoriSantri:  memberOwnedPesantren.kategoriSantri,
      santriPutra:   memberOwnedPesantren.santriPutra,
      santriPutri:   memberOwnedPesantren.santriPutri,
      asatidz:       memberOwnedPesantren.asatidz,
      asatidzah:     memberOwnedPesantren.asatidzah,
      offeredTags:   memberOwnedPesantren.offeredTags,
      neededTags:    memberOwnedPesantren.neededTags,
      pesCoverUrl:   memberOwnedPesantren.coverUrl,
      pesPhone:      pesContacts.phone,
      pesWhatsapp:   pesContacts.whatsapp,
      pesEmail:      pesContacts.email,
      pesCountry: pesAddresses.country,
      pesProvinceId: pesAddresses.provinceId,
      pesRegencyId: pesAddresses.regencyId,
      pesDistrictId: pesAddresses.districtId,
      pesVillageId: pesAddresses.villageId,
      pesIsPhonePublic:    pesContacts.isPhonePublic,
      pesIsWhatsappPublic: pesContacts.isWhatsappPublic,
      pesAddrDetail:   pesAddresses.detail,
      pesAddrPostal:   pesAddresses.postalCode,
      latitude:  pesAddresses.latitude,
      longitude: pesAddresses.longitude,
      showMap:   memberOwnedPesantren.showMap,
      pesDistrictName: pesDistricts.name,
      pesRegencyName:  pesRegencies.name,
      pesProvinceName: pesProvinces.name,
      pesInstagram:  pesSocialMedias.instagram,
      pesFacebook:   pesSocialMedias.facebook,
      pesLinkedin:   pesSocialMedias.linkedin,
      pesTwitter:    pesSocialMedias.twitter,
      pesYoutube:    pesSocialMedias.youtube,
      pesTiktok:     pesSocialMedias.tiktok,
      pesWebsite:    pesSocialMedias.website,
    })
    .from(memberOwnedPesantren)
    .leftJoin(pesContacts,    eq(pesContacts.id,    memberOwnedPesantren.contactId))
    .leftJoin(pesAddresses,   eq(pesAddresses.id,   memberOwnedPesantren.addressId))
    .leftJoin(pesSocialMedias, eq(pesSocialMedias.id, memberOwnedPesantren.socialMediaId))
    .leftJoin(pesDistricts,   eq(pesDistricts.id,   pesAddresses.districtId))
    .leftJoin(pesRegencies,   eq(pesRegencies.id,   pesAddresses.regencyId))
    .leftJoin(pesProvinces,   eq(pesProvinces.id,   pesAddresses.provinceId))
    .where(eq(memberOwnedPesantren.memberId, memberId))
    .orderBy(memberOwnedPesantren.createdAt);
}

export async function getProfessionalRows(memberId: string) {
  return db
    .select({
      id:                 memberProfessionals.id,
      title:               memberProfessionals.title,
      professionCategory:  memberProfessionals.professionCategory,
      professionType:      memberProfessionals.professionType,
      specialization:      memberProfessionals.specialization,
      description:         memberProfessionals.description,
      offeredTags:         memberProfessionals.offeredTags,
      neededTags:          memberProfessionals.neededTags,
      licenseType:         memberProfessionals.licenseType,
      licenseNumber:       memberProfessionals.licenseNumber,
      employmentType:      memberProfessionals.employmentType,
      institution:         memberProfessionals.institution,
      startYear:           memberProfessionals.startYear,
      coverUrl:            memberProfessionals.coverUrl,
      offersService:       memberProfessionals.offersService,
      position:            memberProfessionals.position,
      educationLevel:      memberProfessionals.educationLevel,
      teachingSubject:     memberProfessionals.teachingSubject,
      // Kontak
      phone:              contacts.phone,
      whatsapp:           contacts.whatsapp,
      email:              contacts.email,
      isPhonePublic:      contacts.isPhonePublic,
      isWhatsappPublic:   contacts.isWhatsappPublic,
      isEmailPublic:      contacts.isEmailPublic,
      // Alamat
      addressCountry:    addresses.country,
      addressProvinceId: addresses.provinceId,
      addressRegencyId:  addresses.regencyId,
      addressDistrictId: addresses.districtId,
      addressVillageId:  addresses.villageId,
      addressDetail:     addresses.detail,
      addressPostalCode: addresses.postalCode,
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
    .from(memberProfessionals)
    .leftJoin(contacts,     eq(contacts.id,     memberProfessionals.contactId))
    .leftJoin(addresses,    eq(addresses.id,    memberProfessionals.addressId))
    .leftJoin(socialMedias, eq(socialMedias.id, memberProfessionals.socialMediaId))
    .leftJoin(refProvinces, eq(refProvinces.id, addresses.provinceId))
    .leftJoin(refRegencies, eq(refRegencies.id, addresses.regencyId))
    .leftJoin(refDistricts, eq(refDistricts.id, addresses.districtId))
    .leftJoin(refVillages,  eq(refVillages.id,  addresses.villageId))
    .where(eq(memberProfessionals.memberId, memberId));
}
