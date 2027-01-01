// File Dokumen disimpan di bucket privat; satu-satunya pintu baca = /api/documents/[id]/file.
// Unggah mengembalikan token bertanda tangan: aksi simpan TIDAK PERNAH menerima kunci penyimpanan, nama, atau jenis
// dari browser (bucket privat juga berisi berkas pengajuan produsen).
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { DOC_MIME, DOCX_MIME } from "@/lib/document-file";

export const DOCUMENT_MAX_SIZE = 20 * 1024 * 1024;
export const DOCUMENT_KEY_RE = /^documents\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(pdf|doc|docx)$/;
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export type UploadedDocument = { key: string; name: string; size: number; mime: string };

export function newDocumentKey(mime: string): string {
  const now = new Date();
  const ext = mime === DOCX_MIME ? "docx" : mime === DOC_MIME ? "doc" : "pdf";
  return `documents/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.${ext}`;
}

function sign(payload: string): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET belum diisi");
  return createHmac("sha256", `document-upload:${secret}`).update(payload).digest("base64url");
}

export function signUpload(slug: string, userId: string, file: UploadedDocument): string {
  const payload = Buffer.from(JSON.stringify({ ...file, slug, userId, exp: Date.now() + TOKEN_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** null = token palsu, kedaluwarsa, atau milik tenant/pengguna lain. */
export function readUpload(token: unknown, slug: string, userId: string): UploadedDocument | null {
  if (typeof token !== "string") return null;
  const [payload, mac] = token.split(".");
  if (!payload || !mac) return null;
  const a = Buffer.from(mac), b = Buffer.from(sign(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const v = JSON.parse(Buffer.from(payload, "base64url").toString()) as UploadedDocument & { slug: string; userId: string; exp: number };
  if (v.slug !== slug || v.userId !== userId || v.exp < Date.now() || !DOCUMENT_KEY_RE.test(v.key)) return null;
  return { key: v.key, name: v.name, size: v.size, mime: v.mime };
}
