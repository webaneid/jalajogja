// Satu aturan pembentuk tautan sosial media — dipakai tombol SocialLinks DAN data terstruktur SEO (sameAs).
// instagram/twitter/tiktok disimpan sebagai nama akun; facebook nama atau URL; sisanya URL penuh.
// Selain http/https ditolak (safeHref).
import { safeHref } from "./safe-url";

export type SocialKey = "website" | "instagram" | "facebook" | "linkedin" | "twitter" | "tiktok" | "youtube" | "telegram" | "whatsapp";

const HANDLE_BASE: Partial<Record<SocialKey, string>> = {
  instagram: "https://instagram.com/",
  facebook:  "https://facebook.com/",
  twitter:   "https://x.com/",
  tiktok:    "https://tiktok.com/@",
  telegram:  "https://t.me/",
};

export function socialHref(key: SocialKey, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  const base = HANDLE_BASE[key];
  if (!base || /^https?:\/\//i.test(v)) return safeHref(v);
  // "instagram.com/nama" atau "www.facebook.com/nama" → sudah alamat, bukan nama akun
  if (/^(www\.)?[a-z0-9-]+\.(com|me)\//i.test(v)) return safeHref(v);
  return safeHref(base + v.replace(/^@+/, ""));
}

/** Daftar tautan profil untuk schema.org sameAs — tanpa WhatsApp/Telegram (kontak, bukan profil). */
export function sameAsLinks(socials: Record<string, unknown> | null | undefined): string[] {
  const keys: SocialKey[] = ["website", "instagram", "facebook", "linkedin", "twitter", "tiktok", "youtube"];
  return keys.map((k) => socialHref(k, socials?.[k])).filter((u): u is string => !!u);
}

/** Nama akun X/Twitter tenant untuk twitter:site, mis. "@namaakun". */
export function twitterSite(value: unknown): string | null {
  const href = socialHref("twitter", value);
  const m = href?.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/?$/);
  return m ? `@${m[1]}` : null;
}
