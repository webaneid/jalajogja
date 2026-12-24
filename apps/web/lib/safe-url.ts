// Validasi URL sebelum dipakai sebagai `href` — cegah `javascript:`/`data:` URI scheme dari
// input yang tidak sepenuhnya dipercaya (mis. pickupMapsUrl yang mengalir dari checkout publik
// tanpa auth, lihat docs/arsitektur-billing.md § 14.5). Pakai konstruktor `URL` (bukan
// `startsWith` string) supaya normalisasi protokol konsisten dengan cara browser mem-parsing —
// tidak mudah dilewati trik whitespace/karakter kontrol di awal string.
export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// ── Tautan isian anggota (website, sosmed, foto, cover) ─────────────────────
// Isian bisa berupa URL penuh, "www.contoh.com", atau nama akun. Skema selain http/https ditolak.
// Browser mengabaikan karakter kontrol di dalam URL, jadi dibuang dulu sebelum diperiksa.
const HAS_SCHEME = /^[a-z][a-z0-9+-]*:/i;

/** Untuk disimpan: nilai dibersihkan apa adanya, atau null bila kosong / berskema berbahaya. */
export function safeLinkInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!v || (HAS_SCHEME.test(v) && !isSafeExternalUrl(v))) return null;
  return v;
}

/** Untuk `href`: selalu http/https (alamat tanpa skema diberi https://), atau null. */
export function safeHref(value: string | null | undefined): string | null {
  const v = safeLinkInput(value);
  if (!v) return null;
  return HAS_SCHEME.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
}
