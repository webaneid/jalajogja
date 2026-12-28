import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, user, session, account, verification } from "@jalajogja/db";
import { escapeHtml } from "@/lib/certificate-safety";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidEmailAddress, sendPlatformMail } from "./mail";

const extraOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS
  ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
  : [];

/** `/app/reset-password` atau `/{slug}/reset-password` */
const RESET_PAGE = /^\/[a-z0-9-]+\/reset-password$/;

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: extraOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
    usePlural: false,
  }),
  emailAndPassword: {
    enabled: true,
    // Reset password = ambil alih kembali akun: sesi lama (mungkin milik orang lain) harus mati
    revokeSessionsOnPasswordReset: true,
    // Fallback platform (SMTP env var, satu akun untuk semua tenant) — dipakai saat
    // WhatsApp Gateway tenant tidak tersedia/dibatasi. Lihat lib/mail.ts.
    sendResetPassword: async ({ user: u, url }) => {
      // Tidak ditunggu: lama respons tidak boleh membedakan email terdaftar dari yang tidak
      void sendPlatformMail({
        to:      u.email,
        subject: "Reset Password",
        html: `
          <p>Halo${u.name ? ` ${escapeHtml(u.name)}` : ""},</p>
          <p>Kami menerima permintaan reset password untuk akun Anda. Klik tautan berikut
          untuk membuat password baru (berlaku 1 jam):</p>
          <p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>
          <p>Kalau Anda tidak meminta ini, abaikan saja email ini.</p>
        `,
      }).then((result) => {
        if (!result.ok) console.error("[auth] sendResetPassword gagal:", result.error);
      }).catch((err) => console.error("[auth] sendResetPassword gagal:", err));
    },
  },
  // Masuk dengan Google (ID token) — docs/arsitektur-login-google.md. Mati bila env kosong.
  // Endpoint bawaan /sign-in/social tidak boleh membuat akun (akun tanpa data anggota). Di 1.6.35 jalur
  // ID token TIDAK membaca disableSignUp (1.7 sudah membaca) → tetap dipasang disableImplicitSignUp + tolak requestSignUp (hook di bawah).
  // requireLocalEmailVerified dibiarkan menyala; akun lama disambung lewat /api/akun/google-login.
  socialProviders: process.env.GOOGLE_CLIENT_ID
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, disableImplicitSignUp: true, disableSignUp: true } }
    : {},
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/social" && ctx.body?.requestSignUp) throw new APIError("FORBIDDEN");
      if (ctx.path === "/request-password-reset") {
        const { email, redirectTo } = (ctx.body ?? {}) as { email?: unknown; redirectTo?: unknown };
        // Tautan reset membawa token: hanya boleh mendarat di halaman reset (tanpa pelacak), bukan halaman sembarang
        if (typeof redirectTo !== "string" || !RESET_PAGE.test(redirectTo)) throw new APIError("FORBIDDEN");
        // Hook berjalan sebelum validasi pustaka — nilai ini jadi kunci di memori, jadi batasi dulu panjangnya
        if (typeof email !== "string" || !isValidEmailAddress(email)) throw new APIError("BAD_REQUEST");
        // Batas per alamat email (terdaftar atau tidak): kotak masuk orang tidak bisa dibanjiri dari banyak IP
        if (!checkRateLimit(`reset-email:${email.toLowerCase()}`, 3, 15 * 60_000).allowed) {
          throw new APIError("TOO_MANY_REQUESTS");
        }
      }
    }),
  },
  // Nginx menimpa X-Real-IP dengan IP pengunjung (tidak bisa dipalsukan klien). Bawaan pustaka membaca
  // X-Forwarded-For yang berantai → semua pengunjung berbagi satu jatah pembatas laju.
  advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
  },
});

export type Auth = typeof auth;
