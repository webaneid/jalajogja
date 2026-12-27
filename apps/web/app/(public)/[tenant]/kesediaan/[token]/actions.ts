"use server";
// Aksi publik tanda tangan surat. Tanpa login: tautan acak + 6 digit terakhir nomor HP penerima.

import { createHash, timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import sharp from "sharp";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { checkRateLimit } from "@/lib/rate-limit";
import { encryptPii } from "@jalajogja/db";
import { hashCode, loadConsentLink, textHash } from "@/lib/letter-consent.server";
import { recipientData } from "@/lib/letter-recipient.server";
import { letterBodyHtml } from "@/lib/letter-preview.server";
import { SIGNATURE_PNG_RE } from "@/lib/letter-consent";
import { dropLetterPdf, logLetter } from "@/lib/letter-access.server";

type Fail = { ok: false; error: string };
const CLOSED: Fail = { ok: false, error: "Tautan tidak berlaku atau sudah dijawab. Muat ulang halaman." };

async function open(slug: string, token: string, prefix: string) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`${prefix}:${ip}`, 20, 10 * 60_000).allowed) return null;
  const link = await loadConsentLink(slug, token);
  return link && link.signed && !link.row.answeredAt ? link : null;
}
type Link = NonNullable<Awaited<ReturnType<typeof open>>>;

/**
 * Pengenal penerima: 6 digit terakhir nomor HP di data anggota/kontak (keputusan user; lebih lemah dari kode OTP,
 * untuk MoU nanti dibuat ketat). Maksimal 5 salah lalu terkunci; percobaan dihitung SEBELUM dibandingkan.
 */
async function phoneCheck(slug: string, link: Link, input: string): Promise<Fail | null> {
  const { tenant, letter, row } = link;
  const digits = (await recipientData(slug, tenant, letter)).phone.replace(/\D/g, "");
  if (digits.length < 8) return { ok: false, error: "Nomor HP Anda belum tercatat. Hubungi pengurus." };
  const t = tenant.schema.letterConsents;
  const [attempt] = await tenant.db.update(t).set({ codeAttempts: sql`${t.codeAttempts} + 1` })
    .where(and(eq(t.id, row.id), lt(t.codeAttempts, 5))).returning({ n: t.codeAttempts });
  if (!attempt) return { ok: false, error: "Tautan terkunci karena 5 kali salah. Minta pengurus mengganti tautan." };
  const a = Buffer.from(hashCode(row.token, String(input ?? "").replace(/\D/g, "")));
  const b = Buffer.from(hashCode(row.token, digits.slice(-6)));
  if (!timingSafeEqual(a, b)) {
    return { ok: false, error: `Nomor tidak cocok. Sisa percobaan: ${5 - attempt.n}.` };
  }
  await tenant.db.update(t).set({ codeAttempts: 0 }).where(eq(t.id, row.id));
  return null;
}

/** Isi surat baru dikirim SESUDAH kode benar — ia memuat data pribadi penerima. */
export async function checkConsentCodeAction(slug: string, token: string, code: string): Promise<{ ok: true; html: string; seen: string } | Fail> {
  const link = await open(slug, token, "kesediaan-cek");
  if (!link) return CLOSED;
  const wrong = await phoneCheck(slug, link, code);
  if (wrong) return wrong;
  const html = await letterBodyHtml(slug, link.orgName, link.letter, true);
  return { ok: true, html, seen: textHash(html) };
}

export async function submitConsentAction(
  slug: string, token: string, code: string, answer: "yes" | "no", signature: string, seen: string,
): Promise<{ ok: true } | Fail> {
  const link = await open(slug, token, "kesediaan-jawab");
  if (!link) return CLOSED;
  const wrong = await phoneCheck(slug, link, code);
  if (wrong) return wrong;
  if (answer !== "yes" && answer !== "no") return { ok: false, error: "Pilih bersedia atau tidak bersedia." };

  // Gambar diproses ulang: hanya piksel yang tersisa, ukurannya dibatasi
  let png: string | null = null;
  if (typeof signature === "string" && signature.length <= 200_000 && SIGNATURE_PNG_RE.test(signature)) {
    try {
      const out = await sharp(Buffer.from(signature.split(",")[1]!, "base64"), { limitInputPixels: 1_000_000 })
        .resize(600, 200, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
      png = `data:image/png;base64,${out.toString("base64")}`;
    } catch {
      return { ok: false, error: "Gambar tanda tangan tidak terbaca. Hapus coretan lalu ulangi." };
    }
  }
  if (answer === "yes" && !png) return { ok: false, error: "Tanda tangan wajib diisi." };

  const { tenant, orgName, row, letter } = link;
  // Yang disetujui harus sama dengan yang tampil di layar
  if (seen !== textHash(await letterBodyHtml(slug, orgName, letter, true))) {
    return { ok: false, error: "Isi surat berubah. Muat ulang halaman dan baca kembali." };
  }
  // Data penerima dibekukan bersama tanda tangannya (NIK tetap terenkripsi) + cara verifikasinya
  const { vars: _vars, ...person } = await recipientData(slug, tenant, letter);
  const data = {
    ...person, nik: person.nik ? encryptPii(person.nik) ?? "" : "",
    verifiedVia: "6 digit terakhir nomor HP",
  };
  const t = tenant.schema.letterConsents;
  const now = new Date();
  const statement = { title: letter.subject, bodyHash: seen };
  const hash = createHash("sha256").update(JSON.stringify([row.id, answer, data, statement, png, now.toISOString()])).digest("hex");
  const saved = await tenant.db.transaction(async (tx) => {
    // Kunci surat yang sama dengan penyuntingan: isi tidak berubah di tengah penandatanganan
    await tx.select({ id: tenant.schema.letters.id }).from(tenant.schema.letters).where(eq(tenant.schema.letters.id, letter.id)).for("update");
    const rows = await tx.update(t).set({ answer, data, statement, signaturePng: png, verificationHash: hash, answeredAt: now, codeHash: null })
      .where(and(eq(t.id, row.id), eq(t.token, row.token), isNull(t.answeredAt))).returning({ id: t.id });
    return rows.length > 0;
  });
  if (!saved) return CLOSED;
  await dropLetterPdf(tenant, slug, letter.id);
  await logLetter(tenant, letter.id, person.name, answer === "yes" ? "Menyatakan bersedia" : "Menyatakan tidak bersedia");
  return { ok: true };
}
