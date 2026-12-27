// Aturan kegiatan/rapat untuk Laporan Tahunan (docs/rencana-laporan-tahunan.md § 1 dan § 7). Aman dipakai di client.
import { cleanRich } from "@/lib/rich-text";
import { safeHref } from "@/lib/safe-url";

/** Hanya organisasi resmi IKPM yang membuat laporan: cabang dan forum (marhalah bukan). */
export const hasReportModule = (tenantType: string) => tenantType === "cabang" || tenantType === "forum";

export const PROGRAMS = [
  { id: 1, roman: "I",   name: "Penguatan Silaturahim dan Jaringan Anggota",
    hint: "Silaturahim, pertemuan pengurus, temu alumni, kunjungan, kerja sama antaranggota." },
  { id: 2, roman: "II",  name: "Pembinaan dan Pengembangan SDM",
    hint: "Pengajian, pelatihan, seminar, pengembangan keahlian anggota." },
  { id: 3, roman: "III", name: "Peningkatan Kesejahteraan Anggota",
    hint: "Bantuan sosial, beasiswa, kesehatan, pemberdayaan ekonomi ANGGOTA dan keluarganya." },
  { id: 4, roman: "IV",  name: "Kontribusi terhadap Pondok Modern Darussalam Gontor",
    hint: "Dukungan untuk Pondok: wakaf, infak, sarana, tenaga, pemikiran." },
  { id: 5, roman: "V",   name: "Pengembangan Pendidikan dan Masyarakat",
    hint: "Pendidikan, dakwah dan sosial budaya, ekonomi, layanan informasi, keputrian." },
] as const;

export const SECTORS = ["Pendidikan", "Dakwah dan Sosial Budaya", "Ekonomi", "Layanan Informasi", "Keputrian"];
export const CONTRIBUTION_KINDS = ["Langsung", "Tidak langsung"];
export const MEETING_TYPES = ["Rapat Kerja", "Rapat Pengurus", "Pertemuan Anggota", "Pertemuan Lainnya"];
export const MAX_PHOTOS = 12;

export type DetailField = { key: string; label: string; options?: string[]; money?: boolean; hint?: string };

/** Kolom tambahan mengikuti tabel tiap program di pedoman. */
export function detailFields(kind: string, program: number | null): DetailField[] {
  if (kind === "rapat") return [{ key: "meetingType", label: "Jenis pertemuan", options: MEETING_TYPES }];
  if (program === 2) return [{ key: "field", label: "Bidang pembinaan" }];
  if (program === 3) return [
    { key: "aidForm", label: "Bentuk bantuan" },
    { key: "funding", label: "Sumber dana" },
  ];
  if (program === 4) return [
    { key: "contribution", label: "Jenis kontribusi", options: CONTRIBUTION_KINDS },
    { key: "support", label: "Bentuk dukungan" },
    { key: "value", label: "Nilai (Rp)", money: true, hint: "Yang benar-benar diserahkan. Komitmen yang belum diterima tulis di Capaian." },
  ];
  if (program === 5) return [{ key: "sector", label: "Bidang", options: SECTORS }];
  return [];
}

export type ActivityInput = {
  kind: string;
  program: number | null;
  title: string;
  startDate: string;
  endDate: string;
  location: string;
  audience: string;
  participants: string;
  result: string;
  story: string;
  detail: Record<string, string>;
  photoIds: string[];
  docUrl: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

function validDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "1990-01-01" && v <= "2100-12-31";
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "") || null;

/** Periksa isian dari client; hasilnya siap disimpan. */
export function parseActivity(input: ActivityInput) {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!input || typeof input !== "object") return fail("Isian tidak valid.");
  const kind = input.kind === "rapat" ? "rapat" as const : input.kind === "kegiatan" ? "kegiatan" as const : null;
  if (!kind) return fail("Jenis tidak valid.");
  const program = PROGRAMS.some((p) => p.id === input.program) ? input.program : null;
  if (kind === "kegiatan" && !program) return fail("Pilih Program Pokok dulu.");
  const title = text(input.title, 200);
  if (!title) return fail("Nama wajib diisi.");
  const startDate = String(input.startDate ?? "");
  if (!validDate(startDate)) return fail("Tanggal wajib diisi.");
  const endDate = input.endDate ? String(input.endDate) : null;
  if (endDate && (!validDate(endDate) || endDate < startDate)) return fail("Tanggal selesai tidak boleh sebelum tanggal mulai.");
  const count = String(input.participants ?? "").trim();
  if (count && !/^\d{1,7}$/.test(count)) return fail("Jumlah harus berupa angka.");
  const docRaw = String(input.docUrl ?? "").trim();
  const docUrl = docRaw ? safeHref(docRaw.slice(0, 500)) : null;
  if (docRaw && !docUrl) return fail("Tautan dokumentasi tidak valid.");

  const detail: Record<string, string> = {};
  for (const f of detailFields(kind, program)) {
    let v = String(input.detail?.[f.key] ?? "").trim().slice(0, 300);
    if (f.money) v = v.replace(/\D/g, "").slice(0, 14);
    if (f.options && !f.options.includes(v)) v = "";
    if (v) detail[f.key] = v;
  }
  const result = cleanRich(input.result), story = cleanRich(input.story);
  if (result === null || story === null) return fail("Isian terlalu panjang.");
  const photoIds = Array.isArray(input.photoIds) ? [...new Set(input.photoIds.filter(isUuid))].slice(0, MAX_PHOTOS) : [];

  return {
    ok: true as const,
    values: {
      kind, program, title, startDate, endDate,
      location: text(input.location, 200),
      audience: text(input.audience, 300),
      participants: count ? Number(count) : null,
      result: result || null,
      story: story || null,
      detail, photoIds, docUrl,
    },
  };
}
