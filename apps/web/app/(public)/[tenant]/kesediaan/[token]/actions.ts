"use server";
// Aksi publik form kesediaan. Tanpa login: tautan acak + kode OTP ke nomor/email penerima yang tersimpan.

import { createHash, randomInt, timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import sharp from "sharp";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { checkRateLimit } from "@/lib/rate-limit";
import { consentRecipient, hashCode, loadConsentLink, textHash } from "@/lib/letter-consent.server";
import { SIGNATURE_PNG_RE } from "@/lib/letter-consent";
import { sendWaNotification } from "@/lib/whatsapp";
import { sendMailForTenant } from "@/lib/mail-dispatch.server";
import { dropLetterPdf, logLetter } from "@/lib/letter-access.server";

type Fail = { ok: false; error: string };
type Data = { name: string; alumni: string; phone: string; address: string };
const CLOSED: Fail = { ok: false, error: "Tautan tidak berlaku atau sudah dijawab. Muat ulang halaman." };

async function open(slug: string, token: string, prefix: string) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!checkRateLimit(`${prefix}:${ip}`, 20, 10 * 60_000).allowed) return null;
  const link = await loadConsentLink(slug, token);
  return link && link.signed && !link.row.answeredAt ? link : null;
}
type Link = NonNullable<Awaited<ReturnType<typeof open>>>;

export async function sendConsentCodeAction(slug: string, token: string): Promise<{ ok: true; sentTo: string } | Fail> {
  const link = await open(slug, token, "kesediaan-kirim");
  if (!link) return CLOSED;
  const { tenant, row, letter, orgName } = link;
  const t = tenant.schema.letterConsents;

  // Jeda 60 detik, maksimal 5 kode per jam dan 30 kode seumur tautan — dihitung atomik
  const hourAgo = new Date(Date.now() - 60 * 60_000).toISOString();
  const code = String(randomInt(100000, 1000000));
  const [claimed] = await tenant.db.update(t).set({
    codeHash: hashCode(token, code), codeExpiresAt: new Date(Date.now() + 30 * 60_000), codeAttempts: 0,
    codeSent: sql`CASE WHEN ${t.codeWindowAt} IS NULL OR ${t.codeWindowAt} < ${hourAgo}::timestamptz THEN 1 ELSE ${t.codeSent} + 1 END`,
    codeTotal: sql`${t.codeTotal} + 1`, codeLastAt: new Date(),
    codeWindowAt: sql`CASE WHEN ${t.codeWindowAt} IS NULL OR ${t.codeWindowAt} < ${hourAgo}::timestamptz THEN now() ELSE ${t.codeWindowAt} END`,
  }).where(and(
    eq(t.id, row.id), isNull(t.answeredAt), lt(t.codeTotal, 30),
    sql`(${t.codeLastAt} IS NULL OR ${t.codeLastAt} < ${new Date(Date.now() - 60_000).toISOString()}::timestamptz)`,
    sql`(${t.codeWindowAt} IS NULL OR ${t.codeWindowAt} < ${hourAgo}::timestamptz OR ${t.codeSent} < 5)`,
  )).returning({ id: t.id });
  if (!claimed) return { ok: false, error: "Terlalu banyak permintaan kode. Tunggu semenit; bila tetap ditolak, hubungi pengurus." };

  const { phone, email } = await consentRecipient(slug, tenant, letter.mergeFields, letter.recipient);
  const message = `Kode verifikasi form kesediaan ${orgName}: ${code}. Berlaku 30 menit. Jangan bagikan kepada siapa pun.`;
  if (phone && (await sendWaNotification({ slug, event: "otp_login", to: phone, message, skipEventToggle: true })).ok) {
    return { ok: true, sentTo: `WhatsApp berakhiran ${phone.slice(-4)}` };
  }
  if (email) {
    const sent = await sendMailForTenant(tenant, { to: email, subject: "Kode verifikasi form kesediaan", html: `<p>${message.replace(/[<>&]/g, "")}</p>` });
    if (sent.ok) return { ok: true, sentTo: `email ${email.replace(/^(.{2})[^@]*/, "$1***")}` };
  }
  return { ok: false, error: "Kode belum bisa dikirim. Hubungi pengurus untuk memeriksa nomor atau email Anda." };
}

/** Maksimal 5 tebakan per kode; percobaan dihitung SEBELUM dibandingkan. */
async function codeOk(link: Link, code: string): Promise<boolean> {
  const t = link.tenant.schema.letterConsents;
  const [att] = await link.tenant.db.update(t).set({ codeAttempts: sql`${t.codeAttempts} + 1` })
    .where(and(eq(t.id, link.row.id), lt(t.codeAttempts, 5))).returning({ hash: t.codeHash, until: t.codeExpiresAt });
  if (!att?.hash || !att.until || att.until < new Date()) return false;
  const a = Buffer.from(hashCode(link.row.token, String(code ?? "").replace(/\D/g, ""))), b = Buffer.from(att.hash);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (ok) await link.tenant.db.update(t).set({ codeAttempts: 0 }).where(eq(t.id, link.row.id));
  return ok;
}
const WRONG: Fail = { ok: false, error: "Kode salah atau sudah kedaluwarsa. Minta kode baru bila perlu." };

export async function checkConsentCodeAction(slug: string, token: string, code: string): Promise<{ ok: true; data: Data } | Fail> {
  const link = await open(slug, token, "kesediaan-cek");
  if (!link) return CLOSED;
  if (!(await codeOk(link, code))) return WRONG;
  const { prefill } = await consentRecipient(slug, link.tenant, link.letter.mergeFields, link.letter.recipient);
  return { ok: true, data: prefill };
}

export async function submitConsentAction(
  slug: string, token: string, code: string, answer: "yes" | "no", input: Data, signature: string, seen: string,
): Promise<{ ok: true } | Fail> {
  const link = await open(slug, token, "kesediaan-jawab");
  if (!link) return CLOSED;
  if (!(await codeOk(link, code))) return WRONG;

  const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u2028\u2029]+/g, " ").trim().slice(0, max) : "");
  const data = { name: text(input?.name, 150), alumni: text(input?.alumni, 30), phone: text(input?.phone, 30), address: text(input?.address, 300) };
  if (answer !== "yes" && answer !== "no") return { ok: false, error: "Pilih bersedia atau tidak bersedia." };
  if (!data.name || !data.phone) return { ok: false, error: "Nama dan nomor HP wajib diisi." };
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

  const { tenant, row, letter, form } = link;
  const t = tenant.schema.letterConsents;
  const now = new Date();
  const statement = { title: form.title, statement: form.statement, closing: form.closing };
  // Yang disetujui harus sama dengan yang tampil di layar
  if (seen !== textHash(statement)) return { ok: false, error: "Isi pernyataan berubah. Muat ulang halaman dan baca kembali." };
  // Jejak: ke mana kode verifikasinya dikirim
  const to = await consentRecipient(slug, tenant, letter.mergeFields, letter.recipient);
  const verified = { ...data, verifiedVia: [to.phone && `HP …${to.phone.slice(-4)}`, to.email && to.email.replace(/^(.{2})[^@]*/, "$1***")].filter(Boolean).join(" / ") };
  const hash = createHash("sha256").update(JSON.stringify([row.id, answer, verified, statement, png, now.toISOString()])).digest("hex");
  const saved = await tenant.db.transaction(async (tx) => {
    // Kunci surat yang sama dengan penyuntingan: isi tidak berubah di tengah penandatanganan
    await tx.select({ id: tenant.schema.letters.id }).from(tenant.schema.letters).where(eq(tenant.schema.letters.id, letter.id)).for("update");
    const rows = await tx.update(t).set({ answer, data: verified, statement, signaturePng: png, verificationHash: hash, answeredAt: now, codeHash: null })
      .where(and(eq(t.id, row.id), isNull(t.answeredAt))).returning({ id: t.id });
    return rows.length > 0;
  });
  if (!saved) return CLOSED;
  await dropLetterPdf(tenant, slug, letter.id);
  await logLetter(tenant, letter.id, data.name, answer === "yes" ? "Menyatakan bersedia" : "Menyatakan tidak bersedia");
  return { ok: true };
}
