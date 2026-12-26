import "server-only";
// Pemuat data ekosistem anggota — satu sumber untuk GET /api/akun/* dan halaman admin.
// Pemanggil WAJIB sudah membuktikan memberId milik sesi (anggota) atau tenant (admin).
import { eq } from "drizzle-orm";
import {
  db, memberBusinesses, memberOwnedPesantren, contacts, addresses, socialMedias,
  refProvinces, refRegencies, refDistricts, refVillages,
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
