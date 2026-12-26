// Aturan isian Profesional — SATU sumber untuk form, penyimpanan, dan cek kelengkapan.
// docs/arsitektur-profesional.md § 14.4. Aman diimpor client.
import { EMPLOYMENT_TYPES, LEGACY_EMPLOYMENT_TYPE, EDUCATION_LEVELS } from "./professional-types";

export type ProfessionalFields = {
  offersService?: boolean | null;
  employmentType?: string | null; professionCategory?: string | null; professionType?: string | null;
  institution?: string | null; description?: string | null; startYear?: number | string | null;
  position?: string | null; educationLevel?: string | null; teachingSubject?: string | null;
  addressCountry?: string | null; addressProvinceId?: number | null;
  addressRegencyId?: number | null; addressDistrictId?: number | null;
  offeredTags?: string[] | null; neededTags?: string[] | null;
  whatsapp?: string | null;
};

const filled = (v: unknown) => !!String(v ?? "").trim();

/** Pesan kesalahan pertama, atau null bila entri sah untuk disimpan dengan aturan baru. */
export function professionalError(e: ProfessionalFields): string | null {
  if (typeof e.offersService !== "boolean") return "Pilih dulu apakah Anda membuka jasa profesional.";
  if (!filled(e.employmentType))     return "Status pekerjaan wajib dipilih.";
  if (![...EMPLOYMENT_TYPES, LEGACY_EMPLOYMENT_TYPE].includes(e.employmentType as never)) return "Status pekerjaan tidak dikenal.";
  if (filled(e.educationLevel) && !EDUCATION_LEVELS.includes(e.educationLevel as never)) return "Jenjang tidak dikenal.";
  if (!filled(e.professionCategory)) return "Bidang wajib dipilih.";
  if (!filled(e.professionType))     return "Profesi wajib diisi.";
  if (e.employmentType !== "TNI/Polri" && !filled(e.institution)) return "Instansi / tempat kerja wajib diisi.";
  if (!filled(e.addressCountry) && !(e.addressProvinceId && e.addressRegencyId)) return "Kota tempat kerja wajib diisi.";
  if (!e.offersService) return null;

  if (!e.offeredTags?.length) return "Isi minimal satu produk, jasa, atau layanan yang Anda sediakan.";
  if (!e.neededTags?.length)  return "Isi minimal satu produk, jasa, atau layanan yang Anda cari.";
  if (!filled(e.description)) return "Deskripsi jasa wajib diisi.";
  if (!filled(e.startYear))   return "Tahun mulai berkarir wajib diisi.";
  if (!filled(e.addressCountry) && !e.addressDistrictId) return "Alamat wajib diisi sampai tingkat Kecamatan.";
  if (!filled(e.whatsapp))    return "Nomor WhatsApp wajib diisi.";
  return null;
}

/** Entri dianggap lengkap untuk syarat keanggotaan. Data lama (offersService NULL) memakai aturan lama. */
export function isProfessionalComplete(e: ProfessionalFields): boolean {
  if (e.offersService == null) {
    return filled(e.professionCategory) && filled(e.professionType) && filled(e.description) && filled(e.startYear)
      && (e.addressDistrictId != null || filled(e.addressCountry)) && filled(e.whatsapp);
  }
  return professionalError(e) === null;
}
