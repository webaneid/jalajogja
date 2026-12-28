import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, user, session, account, verification } from "@jalajogja/db";
import { sendPlatformMail } from "./mail";

const extraOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS
  ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
  : [];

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
      const result = await sendPlatformMail({
        to:      u.email,
        subject: "Reset Password",
        html: `
          <p>Halo${u.name ? ` ${u.name}` : ""},</p>
          <p>Kami menerima permintaan reset password untuk akun Anda. Klik tautan berikut
          untuk membuat password baru (berlaku 1 jam):</p>
          <p><a href="${url}">${url}</a></p>
          <p>Kalau Anda tidak meminta ini, abaikan saja email ini.</p>
        `,
      });
      if (!result.ok) {
        console.error("[auth] sendResetPassword gagal:", result.error);
      }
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
    }),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
  },
});

export type Auth = typeof auth;
