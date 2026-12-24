import type { OwnedPesantrenEntry } from "@/components/members/wizard/step5-pesantren"

export type PesantrenRow = {
  id: string
  name: string
  tahunBerdiri: number | null
  luasArea: string | null
  namaPimpinan: string | null
  hpPimpinan: string | null
  kurikulum: string | null
  jenisPondok: string | null
  modelPendidikan: string | null
  kategoriSantri: string | null
  santriPutra: number | null
  santriPutri: number | null
  asatidz: number | null
  asatidzah: number | null
  offeredTags: string[] | null
  neededTags: string[] | null
  pesCoverUrl: string | null
  // Kontak
  pesPhone: string | null
  pesWhatsapp: string | null
  pesEmail: string | null
  // Alamat
  pesCountry: string | null
  pesProvinceId: number | null
  pesRegencyId: number | null
  pesDistrictId: number | null
  pesVillageId: number | null
  pesIsPhonePublic: boolean | null
  pesIsWhatsappPublic: boolean | null
  pesAddrDetail: string | null
  pesAddrPostal: string | null
  latitude: number | null
  longitude: number | null
  showMap: boolean
  pesProvinceName: string | null
  pesRegencyName: string | null
  pesDistrictName: string | null
  // Sosmed
  pesInstagram: string | null
  pesFacebook: string | null
  pesLinkedin: string | null
  pesTwitter: string | null
  pesYoutube: string | null
  pesTiktok: string | null
  pesWebsite: string | null
}

// Baris database → isian form Step5Pesantren
export function toPesantrenEntry(p: PesantrenRow): OwnedPesantrenEntry {
  return {
    id: p.id,
    name: p.name,
    tahunBerdiri: p.tahunBerdiri?.toString() ?? "",
    luasArea: p.luasArea ?? "",
    namaPimpinan: p.namaPimpinan ?? "",
    hpPimpinan: p.hpPimpinan ?? "",
    kurikulum: p.kurikulum ?? "",
    jenisPondok: p.jenisPondok ?? "",
    modelPendidikan: p.modelPendidikan ?? "",
    kategoriSantri: p.kategoriSantri ?? "",
    santriPutra: p.santriPutra?.toString() ?? "",
    santriPutri: p.santriPutri?.toString() ?? "",
    asatidz: p.asatidz?.toString() ?? "",
    asatidzah: p.asatidzah?.toString() ?? "",
    offeredTags: p.offeredTags ?? [],
    neededTags: p.neededTags ?? [],
    phone: p.pesPhone ?? "",
    whatsapp: p.pesWhatsapp ?? "",
    email: p.pesEmail ?? "",
    isPhonePublic: p.pesIsPhonePublic ?? false,
    isWhatsappPublic: p.pesIsWhatsappPublic ?? false,
    addressMode: p.pesCountry ? "overseas" : "indonesia",
    addressCountry: p.pesCountry ?? "",
    provinceId: p.pesProvinceId,
    regencyId: p.pesRegencyId,
    districtId: p.pesDistrictId,
    villageId: p.pesVillageId,
    addressDetail: p.pesAddrDetail ?? "",
    postalCode: p.pesAddrPostal ?? "",
    latitude: p.latitude,
    longitude: p.longitude,
    showMap: p.showMap,
    instagram: p.pesInstagram ?? "",
    facebook: p.pesFacebook ?? "",
    linkedin: p.pesLinkedin ?? "",
    twitter: p.pesTwitter ?? "",
    youtube: p.pesYoutube ?? "",
    tiktok: p.pesTiktok ?? "",
    website: p.pesWebsite ?? "",
    coverUrl: p.pesCoverUrl ?? "",
  }
}
