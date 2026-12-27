// Daftar isian Laporan Tahunan, mengikuti contoh format pedoman PP IKPM (docs/rencana-laporan-tahunan.md § 1).
// Nilai tersimpan hanya bila berbeda dari nilai otomatis; kosong = kembali ke otomatis. Aman dipakai di client.
import { PROGRAMS } from "@/lib/activities";

export type FieldKind = "line" | "text" | "money" | "date";
export type ReportField = { key: string; label: string; kind: FieldKind; group: string; hint?: string };

export const REPORT_TABS = [
  { id: "kegiatan",     label: "Kegiatan & Rapat" },
  { id: "profil",       label: "Profil" },
  { id: "program",      label: "Evaluasi Program" },
  { id: "administrasi", label: "Administrasi & Keuangan" },
  { id: "rencana",      label: "Capaian & Rencana" },
  { id: "penutup",      label: "Pendahuluan & Penutup" },
  { id: "sampul",       label: "Sampul" },
] as const;
export type ReportTab = typeof REPORT_TABS[number]["id"];

const f = (group: string, key: string, label: string, kind: FieldKind = "line", hint?: string): ReportField =>
  ({ group, key, label, kind, hint });

export const MEMBER_ROWS = [
  { key: "member.alumni",  label: "Jumlah alumni Gontor di daerah tersebut" },
  { key: "member.aktif",   label: "Anggota aktif" },
  { key: "member.wilayah", label: "Anggota yang berdomisili di wilayah kerja" },
  { key: "member.luar",    label: "Anggota yang berdomisili di luar wilayah kerja" },
  { key: "member.baru",    label: "Anggota baru yang terdata selama tahun pelaporan" },
  { key: "member.berubah", label: "Anggota yang mengalami perubahan data" },
];

export const ADMIN_ROWS = [
  { key: "admin.suratMasuk",   label: "Surat Masuk" },
  { key: "admin.suratKeluar",  label: "Surat Keluar" },
  { key: "admin.arsip",        label: "Arsip dan Dokumentasi Organisasi" },
  { key: "admin.kepengurusan", label: "Data Kepengurusan" },
  { key: "admin.pesantren",    label: "Data Pondok Pesantren Alumni" },
  { key: "admin.bisnis",       label: "Data Pebisnis Alumni Gontor" },
  { key: "admin.media",        label: "Media Komunikasi Resmi" },
];

/** Baris 2–8 tabel keuangan pedoman. Saldo awal diisi terpisah. */
export const FINANCE_ROWS = [
  { key: "fin.iuran",       label: "Iuran Anggota",            side: "in" },
  { key: "fin.donasi",      label: "Donasi/Sumbangan yang sah", side: "in" },
  { key: "fin.usaha",       label: "Usaha/kegiatan organisasi", side: "in" },
  { key: "fin.masukLain",   label: "Pemasukan Lainnya",        side: "in" },
  { key: "fin.operasional", label: "Pengeluaran Operasional",  side: "out" },
  { key: "fin.program",     label: "Pengeluaran Program Kerja", side: "out" },
  { key: "fin.keluarLain",  label: "Pengeluaran Lainnya",      side: "out" },
] as const;

export const FIELDS: Record<Exclude<ReportTab, "kegiatan">, ReportField[]> = {
  sampul: [
    f("Teks Sampul", "cover.kicker", "Judul kecil"),
    f("Teks Sampul", "cover.year", "Tahun"),
    f("Teks Sampul", "cover.name", "Nama organisasi"),
    f("Teks Sampul", "cover.tagline", "Slogan atau tema (boleh kosong)"),
    f("Teks Sampul", "cover.place", "Kota"),
    f("Teks Sampul", "cover.date", "Tanggal penyusunan", "date"),
  ],
  profil: [
    f("Identitas Organisasi", "identity.name", "Nama Organisasi"),
    f("Identitas Organisasi", "identity.scope", "Lingkup Daerah"),
    f("Identitas Organisasi", "identity.address", "Alamat Sekretariat"),
    f("Identitas Organisasi", "identity.ketua", "Ketua"),
    f("Identitas Organisasi", "identity.sekretaris", "Sekretaris"),
    f("Identitas Organisasi", "identity.bendahara", "Bendahara"),
    f("Identitas Organisasi", "identity.term", "Masa Khidmat"),
    f("Identitas Organisasi", "identity.contact", "Kontak Organisasi"),
    ...MEMBER_ROWS.map((r) => f("Data Keanggotaan", r.key, r.label)),
  ],
  program: PROGRAMS.flatMap((p) => [
    f(`Program ${p.roman}: ${p.name}`, `eval.${p.id}`, "Evaluasi", "text", "Capaian, partisipasi, kendala, dan tindak lanjut."),
    f(`Program ${p.roman}: ${p.name}`, `belum.${p.id}`, "Alasan bila Belum Terlaksana", "text", "Diisi hanya bila program ini tidak ada kegiatannya."),
  ]),
  administrasi: [
    ...ADMIN_ROWS.map((r) => f("Kondisi Administrasi", r.key, r.label)),
    f("Koordinasi dengan Pimpinan Pusat", "koordinasi", "Uraian", "text"),
    f("Pengelolaan Keuangan (Rp)", "fin.saldoAwal", "Saldo Awal Tahun", "money"),
    ...FINANCE_ROWS.map((r) => f("Pengelolaan Keuangan (Rp)", r.key, r.label, "money")),
  ],
  rencana: [
    f("Evaluasi Organisasi", "capaian", "Capaian Organisasi", "text"),
    f("Evaluasi Organisasi", "kendala", "Kendala dan Tantangan", "text"),
    f("Evaluasi Organisasi", "rekomendasi", "Rekomendasi kepada Pimpinan Pusat", "text", "Sebaiknya berupa daftar bernomor."),
  ],
  penutup: [
    f("BAB I Pendahuluan", "latar", "Latar Belakang", "text"),
    f("BAB I Pendahuluan", "maksud", "Maksud dan Tujuan", "text"),
    f("BAB I Pendahuluan", "periode", "Periode Pelaporan", "text"),
    f("BAB VI Penutup", "penutup", "Penutup", "text"),
  ],
};

export const ALL_FIELDS = Object.values(FIELDS).flat();
export const MAX_PLANS = 30;
export const rupiah = (n: number) => `${n < 0 ? "-" : ""}Rp ${Math.abs(n).toLocaleString("id-ID")}`;
