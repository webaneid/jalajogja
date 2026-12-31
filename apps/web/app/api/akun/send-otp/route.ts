export const dynamic = "force-dynamic";
// POST /api/akun/send-otp
// Kirim OTP 6-digit ke nomor WhatsApp via GOWA.
// Rate limit: max 3 OTP per phone per jam.
// OTP berlaku 5 menit.

import { accountExists } from "@/lib/account-exists";
import { anyIsMember, registrationConflict } from "@/lib/account-exists.server";
import { NextRequest, NextResponse }  from "next/server";
import { randomInt }                  from "crypto";
import { db, otpTokens, verification, createTenantDb, getSettings, members, contacts, resolveCheckoutContact } from "@jalajogja/db";
import { eq, and, gt, count, sql }   from "drizzle-orm";
import { sendWaNotification }         from "@/lib/whatsapp";
import { sendClaimOtpEmail }          from "@/lib/account-otp.server";
import { renderTemplateString }       from "@/lib/wa-templates";
import { resolveWaTemplateText }      from "@/lib/wa-notify";
import { accountsByPhone }            from "@/lib/find-user-by-phone";
import { normalizePhone }             from "@/lib/phone";
import { rateLimitGuard, checkRateLimit } from "@/lib/rate-limit";
import { maskPhone }                  from "@/lib/mask-phone";
import type { WaNotifConfig }         from "@/lib/whatsapp";
import { isWaOtpAvailable, isEmailOtpSendable, sendCheckoutOtpEmail } from "@/lib/checkout-otp-channel.server";

const OTP_TTL_MINUTES   = 5;
const RATE_LIMIT_MAX    = 3;  // per phone, per jam
const RATE_LIMIT_WINDOW = 60; // menit

// Pesan untuk orang awam saat kode tidak bisa dikirim: tanpa istilah gateway/admin, selalu beri jalan lain.
// Checkout tidak boleh buntu: pemilik akun yang SUDAH LOGIN tidak diminta OTP untuk datanya sendiri.
function kodeGagal(type: string): string {
  const jalan =
    type === "register"        ? "Coba lagi beberapa saat, atau hubungi pengurus." :
    type === "login"           ? "Masuk dengan email atau Google." :
    type === "checkout_verify" ? "Jika sudah punya akun, login dulu lalu ulangi checkout, atau gunakan nomor HP lain." :
                                 "Gunakan reset lewat email.";
  return `Kode verifikasi belum bisa dikirim saat ini. ${jalan}`;
}

export async function POST(request: NextRequest) {
  // Rate limit per-IP — pelengkap limit per-phone di bawah. Limit per-phone
  // sendiri tidak mencegah satu IP mengirim OTP ke BANYAK nomor berbeda
  // (mis. spam/harassment ke nomor anggota lain, atau biaya WA membengkak).
  const ipBlocked = rateLimitGuard(request, "send-otp", 10, 60_000);
  if (ipBlocked) return ipBlocked;

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Body tidak valid" }, { status: 400 });
  }

  const { phone: rawPhone, type, slug, claimMemberId, email } = body as {
    phone?: string; type?: string; slug?: string; claimMemberId?: string; email?: string;
  };

  if (!type || !slug) {
    return NextResponse.json({ error: "type dan slug wajib diisi" }, { status: 400 });
  }
  if (type !== "register" && type !== "reset_password" && type !== "login" && type !== "checkout_verify") {
    return NextResponse.json({ error: "type tidak valid" }, { status: 400 });
  }

  const validType = type as "register" | "reset_password" | "login" | "checkout_verify";

  // ── Klaim akun member: OTP WAJIB dikirim ke nomor WA yang SUDAH tercatat di data
  // keanggotaan (contacts.whatsapp/phone), BUKAN ke nomor yang diketik bebas oleh
  // pendaftar di form — kalau tidak, OTP tidak pernah membuktikan kepemilikan identitas
  // yang diklaim (siapa saja bisa daftar pakai HP sendiri lalu klaim member manapun).
  const memberKlaim = validType === "register" ? claimMemberId : undefined; // diabaikan untuk type lain
  let phone: string;
  let phoneMasked: string | undefined;
  if (memberKlaim) {
    const [row] = await db
      .select({ phone: contacts.phone, whatsapp: contacts.whatsapp, authUserId: members.betterAuthUserId })
      .from(members)
      .innerJoin(contacts, eq(contacts.id, members.contactId))
      .where(eq(members.id, memberKlaim))
      .limit(1);
    if (row?.authUserId) {
      return NextResponse.json(accountExists(true, "Data Anda"), { status: 409 });
    }
    const onFile = row?.whatsapp ?? row?.phone;
    if (!onFile) {
      return NextResponse.json(
        { error: "Nomor WhatsApp anggota belum terdaftar di data keanggotaan. Hubungi admin untuk verifikasi manual.", help: true },
        { status: 422 },
      );
    }
    phone = normalizePhone(onFile) ?? onFile;
    phoneMasked = maskPhone(phone);
  } else {
    if (!rawPhone) return NextResponse.json({ error: "phone wajib diisi" }, { status: 400 });
    phone = normalizePhone(rawPhone) ?? rawPhone.trim();
    // Hanya angka: huruf/simbol bisa membuat satu nomor lolos batas kirim dengan banyak variasi
    if (!/^\+\d{9,15}$/.test(phone)) {
      return validType === "checkout_verify"
        ? NextResponse.json({ ok: true, found: false })
        : NextResponse.json({ error: "Format nomor tidak valid." }, { status: 400 });
    }
  }

  // Daftar baru dengan nomor yang sudah punya akun: beri tahu sekarang, jangan kirim OTP yang ujungnya ditolak
  if (validType === "register" && !memberKlaim) {
    const akun = await accountsByPhone(phone);
    if (akun.length) {
      // Jawaban ini tidak memakai jatah OTP: dibatasi sendiri, sama ketatnya dengan pendaftaran
      const penuh = rateLimitGuard(request, "register-conflict", 5, 60_000);
      if (penuh) return penuh;
      const konflik = typeof email === "string" && email.trim()
        ? await registrationConflict(email.toLowerCase().trim(), [phone]) : null;
      return NextResponse.json(konflik ?? accountExists(await anyIsMember(akun)), { status: 409 });
    }
  }

  // ── Login & reset password: tolak sebelum kirim OTP kalau nomor belum terdaftar di akun
  // manapun — cegah kirim WA sia-sia (biaya + membingungkan user yang OTP-nya tidak akan pernah
  // valid, karena login-via-otp/verify-otp toh akan menolaknya lagi di titik verifikasi).
  // "register" TIDAK dicek di sini — itu memang untuk nomor baru.
  if (validType === "login" || validType === "reset_password") {
    const akun = await accountsByPhone(phone);
    if (!akun.length) {
      return NextResponse.json({ error: "Nomor ini belum terdaftar di akun manapun." }, { status: 404 });
    }
    if (akun.length > 1) {
      return NextResponse.json(
        { error: "Nomor ini dipakai lebih dari satu akun. Masuk dengan email atau Google, atau hubungi admin." },
        { status: 409 },
      );
    }
  }

  // ── Checkout: auto-isi Nama/Email/Alamat — HANYA kirim OTP kalau nomor cocok dengan data
  // yang sudah ada (member/profile/riwayat tamu tenant ini). Kalau tidak cocok, jangan kirim
  // OTP sama sekali — balas sukses generik `found:false` (BUKAN error) supaya client tahu
  // lanjut isi manual tanpa menampilkan pesan error apa pun. Ini murni kemudahan transaksi,
  // BUKAN alur klaim keanggotaan. Lihat docs/arsitektur-billing.md § 16.
  // Kanal OTP checkout (diisi di blok di bawah). Email HANYA dari sumber terverifikasi
  // (verifiedEmail) — lihat docs/arsitektur-billing.md § "Gate OTP checkout — kanal email".
  let checkoutWaOk = false;
  let checkoutEmail: string | undefined;

  if (validType === "checkout_verify") {
    // Rate limit TERPISAH dan lebih ketat dari budget generik di atas — endpoint ini terpicu
    // otomatis (blur field, bukan klik tombol eksplisit seperti register/login) dan mengirim WA
    // sungguhan ke nomor yang match, jadi lebih rawan disalahgunakan untuk enumerasi nomor
    // terdaftar dari satu IP kalau berbagi budget dengan type lain.
    const checkoutIpBlocked = rateLimitGuard(request, "send-otp-checkout-verify", 5, 10 * 60_000);
    if (checkoutIpBlocked) return checkoutIpBlocked;

    try {
      const checkoutHandle = createTenantDb(slug);
      const { db: checkoutTenantDb, schema: checkoutSchema } = checkoutHandle;
      const match = await resolveCheckoutContact(db, checkoutTenantDb, checkoutSchema, phone);
      if (!match.found) {
        return NextResponse.json({ ok: true, found: false });
      }
      checkoutWaOk = await isWaOtpAvailable(checkoutHandle);
      if (match.verifiedEmail && await isEmailOtpSendable(checkoutHandle)) {
        checkoutEmail = match.verifiedEmail;
      }
      // Tidak ada kanal sama sekali → jangan kirim apa pun dan jangan buka data. checkoutAction
      // menghitung ulang kanal di server dan melanjutkan sebagai tamu tak tertaut.
      if (!checkoutWaOk && !checkoutEmail) {
        return NextResponse.json({ ok: true, found: false });
      }
    } catch (err) {
      // Kegagalan teknis di titik lookup TIDAK BOLEH memblokir checkout — anggap sama seperti
      // tidak cocok apa pun, customer lanjut isi manual.
      console.error("[send-otp checkout_verify] resolveCheckoutContact gagal:", err);
      return NextResponse.json({ ok: true, found: false });
    }
  }

  // Untuk checkout_verify, titik ini hanya tercapai kalau nomor SUDAH match — setiap response
  // error setelah ini menyertakan `found: true` supaya form checkout tahu OTP tetap wajib
  // (server checkoutAction akan menolak tanpa verifikasi), bukan menganggap nomor tak terdaftar.
  const foundExtra = validType === "checkout_verify" ? { found: true } : {};

  // ── Rate limiting ──────────────────────────────────────────────────────────────
  const windowStart = new Date(Date.now() - RATE_LIMIT_WINDOW * 60 * 1000);
  const [{ total }] = await db
    .select({ total: count() })
    .from(otpTokens)
    .where(and(
      eq(otpTokens.phone, phone),
      eq(otpTokens.type, validType),
      gt(otpTokens.createdAt, windowStart),
    ));

  // Hitungan DB di atas + penghitung memori (menutup permintaan bersamaan yang lolos hitungan DB)
  if (Number(total) >= RATE_LIMIT_MAX
      || !checkRateLimit(`otp-send:${validType}:${phone}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW * 60_000).allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan OTP. Coba lagi dalam ${RATE_LIMIT_WINDOW} menit.`, ...foundExtra },
      { status: 429 },
    );
  }

  // ── Matikan OTP lama (JANGAN dihapus: barisnya dipakai menghitung batas per jam) ──
  await db.update(otpTokens).set({ expiresAt: new Date() }).where(and(
    eq(otpTokens.phone, phone),
    eq(otpTokens.type, validType),
    sql`${otpTokens.usedAt} IS NULL`,
  ));

  // ── Generate OTP ──────────────────────────────────────────────────────────────
  const code      = String(randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const [otp] = await db.insert(otpTokens).values({
    phone,
    code,
    type: validType,
    slug,
    expiresAt,
  }).returning({ id: otpTokens.id });

  // Kode klaim diikat ke anggota yang dituju: nomor saja tidak cukup, beberapa data bisa bernomor sama
  if (memberKlaim) {
    await db.insert(verification).values({
      id: crypto.randomUUID(), identifier: `claim-otp:${otp!.id}`, value: memberKlaim, expiresAt,
    });
  }

  // ── Ambil nama organisasi dari settings ───────────────────────────────────────
  let orgName = "Aplikasi";
  const tenantClient = createTenantDb(slug);
  try {
    const generalCfg = await getSettings(tenantClient, "general");
    const notifCfg    = await getSettings(tenantClient, "notif");

    orgName = (generalCfg["site_name"] as string | undefined) ?? orgName;

    // Verifikasi WA dikonfigurasi sebelum kirim (kecuali untuk login — boleh kirim meski belum verified)
    const waCfg = notifCfg["whatsapp_config"] as WaNotifConfig | undefined;
    // Klaim akun tetap jalan lewat email bila WhatsApp tenant tidak aktif
    if (validType !== "checkout_verify" && !memberKlaim && (!waCfg?.device_id || !waCfg.verified)) {
      return NextResponse.json({ error: kodeGagal(validType), ...foundExtra }, { status: 503 });
    }

  } catch {
    return NextResponse.json({ error: "Gagal membaca konfigurasi tenant.", ...foundExtra }, { status: 500 });
  }

  // ── Kirim via WA ──────────────────────────────────────────────────────────────
  const eventKey = type === "register"         ? "otp_register"
                 : type === "login"            ? "otp_login"
                 : type === "checkout_verify"  ? "otp_checkout_verify"
                 :                                "otp_reset_password";
  const tpl      = await resolveWaTemplateText(tenantClient, eventKey);
  const message  = tpl ? renderTemplateString(tpl, {
    orgName,
    otp:    code,
    expiry: String(OTP_TTL_MINUTES),
  }) : null;

  if (!message) {
    return NextResponse.json({ error: kodeGagal(validType) }, { status: 500 });
  }

  // Checkout: WA dulu (bila tersedia), gagal/tidak tersedia → email terdaftar dengan kode yang sama.
  if (validType === "checkout_verify") {
    let delivered = false;
    let channel: "wa" | "email" = "wa";
    if (checkoutWaOk) {
      delivered = (await sendWaNotification({ slug, event: eventKey, to: phone, message })).ok;
    }
    if (!delivered && checkoutEmail) {
      delivered = await sendCheckoutOtpEmail({ tenantDb: tenantClient, to: checkoutEmail, code, orgName, expiryMinutes: OTP_TTL_MINUTES });
      channel = "email";
    }
    if (!delivered) {
      return NextResponse.json({ error: "Gagal mengirim kode verifikasi. Coba kirim ulang.", ...foundExtra }, { status: 503 });
    }
    void channel; // jenis kanal sengaja tidak dikirim ke klien (hindari bocor info)
    return NextResponse.json({ ok: true, expiresIn: OTP_TTL_MINUTES, found: true });
  }

  const result = await sendWaNotification({ slug, event: eventKey, to: phone, message });

  // WhatsApp mati/gagal → email data anggota, HANYA untuk klaim akun (lihat lib/account-otp.server.ts)
  if (!result.ok && memberKlaim) {
    const mailed = await sendClaimOtpEmail({ claimMemberId: memberKlaim, code, orgName, minutes: OTP_TTL_MINUTES });
    if (mailed) return NextResponse.json({ ok: true, expiresIn: OTP_TTL_MINUTES, phoneMasked });
  }

  if (!result.ok) {
    console.error("[send-otp] WA gagal:", slug, result.reason); // alasan teknis hanya di log
    return NextResponse.json({ error: kodeGagal(validType), ...foundExtra }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    expiresIn: OTP_TTL_MINUTES,
    phoneMasked,
  });
}
