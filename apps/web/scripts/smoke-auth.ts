// Regresi alur login inti (jalankan sebelum & sesudah ganti versi better-auth). HANYA DB lokal.
// bun run --preload ./scripts/stub-server-only.ts scripts/smoke-auth.ts
import { and, eq, like } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db, user, session, profiles, otpTokens, verification } from "@jalajogja/db";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");
for (const k of Object.keys(process.env)) if (k.startsWith("SMTP_") || k.startsWith("RESEND")) delete process.env[k];

const { auth } = await import("@/lib/auth");
const { POST: otpLogin } = await import("@/app/api/akun/login-via-otp/route");

let failed = 0;
const check = (name: string, ok: boolean) => { if (!ok) failed++; console.log(ok ? "ok  " : "GAGAL", name); };
const origin = process.env.BETTER_AUTH_URL ?? "http://localhost:6202";
const call = (path: string, body?: unknown, cookie = "", from = origin) => auth.handler(new Request(`${origin}/api/auth${path}`, {
  method: body ? "POST" : "GET",
  headers: { "content-type": "application/json", origin: from, ...(cookie && { cookie }) },
  ...(body ? { body: JSON.stringify(body) } : {}),
}));
const cookieOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const who = async (cookie: string) => (await (await call("/get-session", undefined, cookie)).json())?.user?.email ?? null;

const tag = `smoke-auth-${Date.now()}`;
const email = `${tag}@smoke.test`, password = crypto.randomUUID();
const phone = `+6289${String(Date.now()).slice(-9)}`;
let userId = "";
try {
  const up = await auth.api.signUpEmail({ body: { email, password, name: tag } });
  userId = up.user.id;
  check("daftar email", !!userId);

  const wrong = { email, password: crypto.randomUUID() };   // acak, pasti bukan yang benar
  const bad = await call("/sign-in/email", wrong);
  check("password salah ditolak", bad.status === 401);
  const good = await call("/sign-in/email", { email, password });
  const cookie = cookieOf(good);
  check("masuk email + password", good.status === 200 && cookie.includes("session_token"));
  check("sesi terbaca", (await who(cookie)) === email);
  check("permintaan dari situs lain ditolak", (await call("/sign-out", {}, cookie, "https://jahat.example")).status === 403);

  const out = await call("/sign-out", {}, cookie);
  check("keluar mematikan sesi", out.status === 200 && (await who(cookie)) === null);

  // Lupa password lewat email: tautan → password baru; password lama dan sesi lama mati
  const before = cookieOf(await call("/sign-in/email", { email, password }));
  check("tautan reset ke halaman lain ditolak", (await call("/request-password-reset", { email, redirectTo: "/forcreator/" })).status === 403);
  check("tautan reset halaman tenant diterima", (await call("/request-password-reset", { email, redirectTo: "/pc-ikpm-jogjakarta/reset-password" })).status === 200);
  await db.delete(verification).where(eq(verification.value, userId));
  check("minta tautan reset", (await call("/request-password-reset", { email, redirectTo: "/app/reset-password" })).status === 200);
  const [row] = await db.select().from(verification).where(and(eq(verification.value, userId), like(verification.identifier, "reset-password:%")));
  const next = crypto.randomUUID();
  const reset = { token: row?.identifier.split(":")[1], newPassword: next };
  check("password diganti lewat tautan", (await call("/reset-password", reset)).status === 200);
  check("sesi lama dikeluarkan", (await who(before)) === null);
  check("password lama ditolak", (await call("/sign-in/email", { email, password })).status === 401);
  check("password baru diterima", (await call("/sign-in/email", { email, password: next })).status === 200);
  check("tautan hanya sekali pakai", (await call("/reset-password", reset)).status === 400);

  const junk = await call("/request-password-reset", { email: "a".repeat(5000) + "@x.id", redirectTo: "/app/reset-password" });
  check("email kepanjangan ditolak sebelum disimpan", junk.status === 400);
  const odd = await call("/request-password-reset", { email: { toString: 1 }, redirectTo: "/app/reset-password" });
  check("email bukan teks ditolak tanpa galat server", odd.status === 400);
  // Sudah 2 permintaan sah di atas: yang ke-3 lolos, ke-4 dibatasi
  const ask = () => call("/request-password-reset", { email, redirectTo: "/app/reset-password" });
  check("permintaan reset ke-3 diterima", (await ask()).status === 200);
  check("permintaan reset ke-4 per email dibatasi", (await ask()).status === 429);
  await db.delete(verification).where(eq(verification.value, userId));
  const { getIP } = await import("@better-auth/core/utils/ip");
  const headers = new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.9, 172.64.0.1" });
  check("IP pengunjung dibaca dari X-Real-IP", getIP(headers, auth.options) === "203.0.113.7");

  // Sesi buatan aplikasi sendiri (masuk lewat OTP) harus tetap dikenali pustaka
  await db.insert(profiles).values({ name: tag, email, phone, betterAuthUserId: userId });
  await db.insert(otpTokens).values({ phone, code: "135790", type: "login", slug: "forcreator", expiresAt: new Date(Date.now() + 300_000) });
  const otp = await otpLogin(new NextRequest(`${origin}/api/akun/login-via-otp`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, code: "135790", slug: "forcreator" }),
  }));
  const otpCookie = otp.cookies.getAll().map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  check("masuk lewat OTP", otp.status === 200);
  check("sesi OTP dikenali", (await who(otpCookie)) === email);

  const social = await call("/sign-in/social", { provider: "google", requestSignUp: true, idToken: { token: "x.y.z" } });
  check("daftar lewat jalur sosial bawaan ditolak", social.status === 403);   // 403 = penjaga di lib/auth.ts, bukan token tak sah
} finally {
  await db.delete(otpTokens).where(eq(otpTokens.phone, phone));
  await db.delete(profiles).where(eq(profiles.phone, phone));
  if (userId) { await db.delete(session).where(eq(session.userId, userId)); await db.delete(user).where(eq(user.id, userId)); }
}
console.log(failed ? `${failed} GAGAL` : "semua lolos");
process.exit(failed ? 1 : 0);
