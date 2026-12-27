// Variabel buatan sendiri di isi surat: {{acara}}, {{tanggal}}, … (nama tanpa titik).
// Nilainya disimpan di letters.merge_fields dengan awalan "var.". Murni — dipakai server dan browser.
import { ID_MONTHS } from "./letter-date";

export const VAR_PREFIX = "var.";
const PATTERN = /\{\{\s*([A-Za-z0-9_ ]{1,40}?)\s*\}\}/g;
const DAYS = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export const isDateVariable = (name: string) => /tanggal|tgl/.test(name);

/** Nama variabel buatan sendiri di isi surat, urut kemunculan, tanpa ganda. */
export function extractVariables(body: string | null | undefined): string[] {
  const names = [...(body ?? "").matchAll(PATTERN)].map((m) => m[1]!.toLowerCase()).filter((n) => n !== "today");
  return [...new Set(names)];
}

/** `hari` tidak perlu diisi bila ada tanggal yang bisa dihitung. */
export const isDerived = (name: string, names: string[]) => name === "hari" && names.some(isDateVariable);

/** Nilai siap cetak per nama variabel. Yang kosong tidak disertakan, supaya {{…}} tetap tampak. */
export function variableValues(mergeFields: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  let firstDate: Date | null = null;
  for (const [key, raw] of Object.entries((mergeFields ?? {}) as Record<string, unknown>)) {
    if (!key.startsWith(VAR_PREFIX) || typeof raw !== "string" || !raw.trim()) continue;
    const name = key.slice(VAR_PREFIX.length);
    const iso = isDateVariable(name) && /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (iso) {
      const date = new Date(Date.UTC(+iso[1]!, +iso[2]! - 1, +iso[3]!));
      if (!firstDate || name === "tanggal") firstDate = date;
      out[name] = `${date.getUTCDate()} ${ID_MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
    } else out[name] = raw.trim();
  }
  if (!out.hari && firstDate) out.hari = DAYS[firstDate.getUTCDay()]!;
  return out;
}

/** Ganti bagian `var.*` milik sebuah salinan dengan milik induk; data penerima tidak disentuh. */
export function withVariables(target: unknown, source: unknown): Record<string, string> {
  const keep = Object.entries((target ?? {}) as Record<string, string>).filter(([k]) => !k.startsWith(VAR_PREFIX));
  const vars = Object.entries((source ?? {}) as Record<string, string>).filter(([k]) => k.startsWith(VAR_PREFIX));
  return Object.fromEntries([...keep, ...vars]);
}

/** Satu daftar untuk halaman template dan form surat: data penerima (dari anggota/kontak) + tempat tanda tangan. */
export const RECIPIENT_VARS: { v: string; desc: string }[] = [
  ["recipient.name", "Nama penerima"], ["recipient.alumni", "Alumni tahun"], ["recipient.phone", "Nomor HP penerima"],
  ["recipient.email", "Email penerima"], ["recipient.address", "Alamat lengkap penerima"],
  ["recipient.number", "Nomor anggota"], ["recipient.stambuk", "Stambuk"], ["recipient.nik", "NIK (hanya anggota)"],
  ["recipient.birth_place", "Tempat lahir"], ["recipient.birth_date", "Tanggal lahir"],
  ["recipient.gender", "Jenis kelamin"], ["recipient.title", "Gelar/jabatan penerima"],
  ["recipient.organization", "Instansi penerima"],
].map(([name, desc]) => ({ v: `{{${name}}}`, desc: desc! }));

export const SIGNATURE_VARS = [
  { v: "{{ttd.penerima}}", desc: "Tempat tanda tangan penerima" },
  { v: "{{ttd.pengurus}}", desc: "Tempat tanda tangan pengurus (opsional)" },
];
