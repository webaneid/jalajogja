// Kategori & jenis profesi untuk Direktori Profesional.
// Disederhanakan dari BPS KBJI 2014 Golongan Pokok 2 "Profesional" (basis ISCO-08).
// Arsitektur lengkap: docs/arsitektur-profesional.md § 2

export const PROFESSION_CATEGORIES = [
  "Sains, Teknik & Rekayasa",
  "Kesehatan",
  "Pendidikan & Akademik",
  "Bisnis, Keuangan & Manajemen",
  "Teknologi Informasi",
  "Hukum, Sosial & Budaya",
  "Kreatif",
  "Pemerintahan, Keamanan & Militer",
  "Lainnya",
] as const;

export type ProfessionCategory = typeof PROFESSION_CATEGORIES[number];

// Daftar kurasi jenis profesi per kategori — suggestion di combobox, bukan closed enum.
// Anggota tetap bisa ketik jenis profesi lain yang belum ada di sini (§2.5).
export const PROFESSION_TYPES_BY_CATEGORY: Record<ProfessionCategory, string[]> = {
  "Kesehatan": [
    "Dokter Umum", "Dokter Spesialis", "Dokter Gigi", "Perawat", "Bidan",
    "Apoteker", "Dokter Hewan", "Ahli Gizi", "Fisioterapis",
  ],
  "Hukum, Sosial & Budaya": [
    "Pengacara / Advokat", "Notaris", "Hakim", "Jaksa", "Psikolog",
    "Jurnalis / Wartawan", "Penulis", "Pekerja Sosial",
  ],
  "Sains, Teknik & Rekayasa": [
    "Insinyur Sipil", "Insinyur Mesin", "Insinyur Elektro", "Insinyur Industri",
    "Arsitek", "Perencana Wilayah & Kota", "Peneliti Sains",
  ],
  "Bisnis, Keuangan & Manajemen": [
    "Akuntan", "Konsultan Manajemen", "Konsultan Pajak", "Analis Keuangan",
    "Aktuaris", "Auditor",
  ],
  "Pendidikan & Akademik": [
    "Guru", "Dosen", "Peneliti / Akademisi", "Instruktur / Trainer",
  ],
  "Teknologi Informasi": [
    "Software Engineer / Developer", "Data Scientist / Analyst", "System Analyst",
    "IT Consultant", "Cyber Security Specialist",
  ],
  // Diturunkan dari 9 Bidang Usaha forum "Forcreator" (kreator & pekerja seni) — setiap
  // profesi entitas terpisah kalau memang beda pekerjaan (pola sama Kesehatan: Dokter≠
  // Perawat≠Bidan). "Arsitek" sengaja tidak diduplikasi di sini — sudah ada di kategori
  // "Sains, Teknik & Rekayasa"; Interior & Arsitektur di sini hanya sisi Desainer Interior.
  "Kreatif": [
    "Kaligrafer", "Desainer Grafis / Komunikasi Visual", "Desainer Interior",
    "Aktor/Aktris Teater", "Penulis Sastra / Sastrawan",
    "Fotografer", "Videografer / Sutradara Film", "Editor Video/Audio",
    "Pelukis", "Ilustrator",
    "Musisi", "Vokalis / Penyanyi", "Komposer / Arranger",
    "Seniman Instalasi & Kontemporer",
    "Perajin / Pengrajin Kriya",
  ],
  // Rumpun aparatur negara — di KBJI/ISCO TNI/Polri sebenarnya golongan pokok TERPISAH
  // ("Angkatan Bersenjata"), bukan bagian "Profesional" — tapi dipisah jadi kategori sendiri
  // di sini (bukan dipaksa masuk 6 kategori profesional di atas) karena banyak alumni Gontor
  // berkarier di jalur ini. Hakim & Jaksa SENGAJA tidak diduplikasi ke sini — sudah ada di
  // "Hukum, Sosial & Budaya" (pola sama "Arsitek" yang tidak diduplikasi ke "Kreatif").
  "Pemerintahan, Keamanan & Militer": [
    "TNI Angkatan Darat", "TNI Angkatan Laut", "TNI Angkatan Udara", "Polisi (POLRI)",
    "Kepala Desa / Perangkat Desa", "Anggota Legislatif (DPR/DPRD/DPD)",
    "Kepala Daerah / Wakil Kepala Daerah", "Aparatur Sipil Negara (ASN) / Pejabat Struktural",
    "Diplomat", "Petugas Imigrasi", "Petugas Bea Cukai", "Petugas Pemasyarakatan",
    "Satpol PP", "Pemadam Kebakaran", "Politikus / Fungsionaris Partai Politik",
  ],
  "Lainnya": [],
};

export const EMPLOYMENT_TYPES = [
  "ASN/PPPK", "Honorer", "TNI/Polri", "Pegawai BUMN/BUMD", "Pegawai Swasta", "Yayasan/Pesantren/Lembaga",
  "Praktik Mandiri", "Freelance/Konsultan Lepas", "Pemilik Firma/Klinik/Kantor",
] as const;
/** Nilai lama: tetap sah bila sudah tersimpan, tidak ditawarkan untuk isian baru. */
export const LEGACY_EMPLOYMENT_TYPE = "Karyawan/Pegawai";

export const EDUCATION_CATEGORY = "Pendidikan & Akademik";
export const EDUCATION_LEVELS = [
  "PAUD/TK", "SD/MI", "SMP/MTs", "SMA/MA/SMK", "Pesantren/KMI", "Perguruan Tinggi", "Kursus/Nonformal",
] as const;

/** Nama panjang untuk form dan panduan pendaftaran (direktori publik tetap "Profesional"). */
export const PROFESSIONAL_LONG_LABEL = "Profesional / ASN / Pegawai / Pendidik";
