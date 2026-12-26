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
