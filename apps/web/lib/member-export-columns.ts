// Daftar kolom Export Anggota — dipakai form (client) dan server (daftar putih). Tanpa import DB.
import type { EkosistemModulesConfig } from "@/lib/ekosistem-modules";

/** Naikkan bila teks berubah: versi ini yang dicatat di member_export_logs. */
export const EXPORT_AGREEMENT_VERSION = "2026-12-29";
export const EXPORT_AGREEMENT_TEXT =
  "Saya mengekspor data pribadi anggota atas nama organisasi. Setelah file diunduh, penyimpanan, penggunaan, "
  + "penyebaran, dan kebocoran data di dalamnya menjadi tanggung jawab saya dan organisasi, di luar tanggung jawab "
  + "penyedia platform. Data hanya dipakai untuk keperluan organisasi, tidak diberikan kepada pihak yang tidak "
  + "berhak, dan dihapus bila tidak diperlukan lagi (UU 27/2022 tentang Pelindungan Data Pribadi).";

export type ExportSheet = "anggota" | "pendidikan" | "usaha" | "pesantren" | "profesional";
export type ExportColumn = { key: string; label: string; checked?: boolean; sensitive?: boolean; forumOnly?: boolean };
export type ExportGroup = { title: string; sheet: ExportSheet; columns: ExportColumn[] };

export const EXPORT_GROUPS: ExportGroup[] = [
  { title: "Identitas", sheet: "anggota", columns: [
    { key: "nomorForum",   label: "Nomor Keanggotaan Forum", checked: true, forumOnly: true },
    { key: "nomorIkpm",    label: "Nomor Anggota IKPM", checked: true },
    { key: "nama",         label: "Nama", checked: true },
    { key: "nik",          label: "NIK", sensitive: true },
    { key: "gender",       label: "Jenis Kelamin", checked: true },
    { key: "tanggalLahir", label: "Tanggal Lahir", sensitive: true },
    { key: "tempatLahir",  label: "Tempat Lahir" },
    { key: "alumni",       label: "Alumni (tahun)", checked: true },
    { key: "periode1999",  label: "Periode Angkatan 1999" },
    { key: "stambuk",      label: "No Stambuk Gontor" },
    { key: "profesi",      label: "Profesi" },
    { key: "cabang",       label: "PC IKPM Cabang" },
    { key: "waliSantri",   label: "Wali Santri" },
    { key: "domisili",     label: "Status Domisili" },
  ] },
  { title: "Keanggotaan", sheet: "anggota", columns: [
    { key: "status",       label: "Status Keanggotaan" },
    { key: "bergabung",    label: "Tanggal Bergabung" },
    { key: "klaim",        label: "Sudah Klaim Akun" },
  ] },
  { title: "Kontak dan Media Sosial", sheet: "anggota", columns: [
    { key: "hp",        label: "No HP", checked: true },
    { key: "whatsapp",  label: "No WhatsApp", checked: true },
    { key: "email",     label: "Email", checked: true },
    { key: "instagram", label: "Instagram" },
    { key: "facebook",  label: "Facebook" },
    { key: "linkedin",  label: "LinkedIn" },
    { key: "website",   label: "Website" },
  ] },
  { title: "Alamat Rumah", sheet: "anggota", columns: [
    { key: "alamat",    label: "Alamat" },
    { key: "desa",      label: "Desa/Kelurahan" },
    { key: "kecamatan", label: "Kecamatan" },
    { key: "kabupaten", label: "Kabupaten/Kota", checked: true },
    { key: "provinsi",  label: "Provinsi", checked: true },
    { key: "kodePos",   label: "Kode Pos" },
    { key: "negara",    label: "Negara" },
  ] },
  { title: "Pendidikan", sheet: "pendidikan", columns: [
    { key: "eduJenjang", label: "Jenjang" },
    { key: "eduLembaga", label: "Lembaga" },
    { key: "eduJurusan", label: "Jurusan" },
    { key: "eduMasuk",   label: "Tahun Masuk" },
    { key: "eduLulus",   label: "Tahun Lulus" },
    { key: "eduKampus",  label: "Kampus Gontor" },
  ] },
  { title: "Usaha", sheet: "usaha", columns: [
    { key: "bizNama",      label: "Nama Usaha" },
    { key: "bizMerk",      label: "Merk / Brand" },
    { key: "bizDeskripsi", label: "Deskripsi Usaha" },
    { key: "bizKategori",  label: "Kategori Usaha" },
    { key: "bizSektor",    label: "Sektor" },
    { key: "bizBidang",    label: "Bidang Usaha" },
    { key: "bizHukum",     label: "Badan Hukum" },
    { key: "bizPosisi",    label: "Posisi" },
    { key: "bizKaryawan",  label: "Jumlah Karyawan" },
    { key: "bizCabang",    label: "Jumlah Cabang" },
    { key: "bizOmzet",     label: "Omzet Pertahun", sensitive: true },
    { key: "bizAlamat",    label: "Alamat Usaha" },
    { key: "bizKabupaten", label: "Kabupaten/Kota Usaha" },
    { key: "bizProvinsi",  label: "Provinsi Usaha" },
    { key: "bizTelepon",   label: "Telepon Usaha" },
    { key: "bizWhatsapp",  label: "WhatsApp Usaha" },
  ] },
  { title: "Pesantren", sheet: "pesantren", columns: [
    { key: "psnNama",      label: "Nama Pesantren" },
    { key: "psnTahun",     label: "Tahun Berdiri" },
    { key: "psnKurikulum", label: "Kurikulum" },
    { key: "psnModel",     label: "Model Pendidikan" },
    { key: "psnPutra",     label: "Santri Putra" },
    { key: "psnPutri",     label: "Santri Putri" },
    { key: "psnKabupaten", label: "Kabupaten/Kota Pesantren" },
    { key: "psnProvinsi",  label: "Provinsi Pesantren" },
  ] },
  { title: "Profesional", sheet: "profesional", columns: [
    { key: "proKategori",     label: "Kategori Profesi" },
    { key: "proJenis",        label: "Jenis Profesi" },
    { key: "proSpesialisasi", label: "Spesialisasi" },
    { key: "proInstansi",     label: "Instansi" },
    { key: "proJabatan",      label: "Jabatan" },
    { key: "proStatusKerja",  label: "Status Kerja" },
  ] },
];

/** Kelompok yang boleh diekspor tenant ini (modul nonaktif hilang; nomor forum hanya untuk forum). */
export function availableExportGroups(forum: boolean, modules: EkosistemModulesConfig): ExportGroup[] {
  return EXPORT_GROUPS
    .filter((g) => (g.sheet !== "usaha" && g.sheet !== "pesantren" && g.sheet !== "profesional") || modules[g.sheet])
    .map((g) => ({ ...g, columns: g.columns.filter((c) => forum || !c.forumOnly) }));
}
