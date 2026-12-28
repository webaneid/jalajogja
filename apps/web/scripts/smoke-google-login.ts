// Uji masuk dengan Google (DB LOKAL). Token Google dipalsukan: pemeriksaan tanda tangannya diganti stub.
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-google-login.ts
import { and, eq, like } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db, user, account, members } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
process.env.GOOGLE_CLIENT_ID = "uji.apps.googleusercontent.com";

const { auth } = await import("@/lib/auth");
const { issueActivationCode, redeemActivationCode } = await import("@/lib/activation-code.server");
const { POST } = await import("@/app/api/akun/google-login/route");
const google = (await auth.$context).socialProviders.find((p) => p.id === "google");
if (google) google.idToken = { verify: async (t: string) => !t.endsWith(".palsu") };

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const tok = (email: string, verified = true, tail = "ok") =>
  `${b64({ alg: "RS256", kid: "x" })}.${b64({ sub: `sub-${email}`, email, email_verified: verified, name: "Uji" })}.${tail}`;

let n = 0, gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
async function masuk(body: object, origin = "http://localhost") {
  const res = await POST(new NextRequest("http://localhost/api/akun/google-login", {
    method: "POST",
    headers: { "content-type": "application/json", origin, host: "localhost", "x-forwarded-for": `10.0.0.${++n}` },
    body: JSON.stringify(body),
  }));
  const data = await res.json() as { status?: string; user?: { email: string } };
  return { code: res.status, ...data, cookie: res.headers.get("set-cookie") ?? "" };
}
const cari = async (email: string) => (await db.select().from(user).where(eq(user.email, email)))[0];
const punya = async (userId: string, provider: string) =>
  (await db.select().from(account).where(and(eq(account.userId, userId), eq(account.providerId, provider)))).length > 0;
const sandi = `uji-${crypto.randomUUID()}`;
const daftar = (email: string) => auth.api.signUpEmail({ body: { name: "Uji", email, password: sandi } });

try {
  const [a, b, baru] = ["tes-google-a@contoh.test", "tes-google-b@contoh.test", "tes-google-baru@contoh.test"];
  cek("belum ada akun", (await masuk({ idToken: tok(baru) })).status === "no_account" && !(await cari(baru)));
  cek("token palsu ditolak", (await masuk({ idToken: tok(a, true, "palsu") })).code === 401);
  cek("email Google belum terverifikasi ditolak", (await masuk({ idToken: tok(a, false) })).code === 401);
  cek("dari situs lain ditolak", (await masuk({ idToken: tok(a) }, "https://jahat.example")).code === 403);

  await daftar(a);
  const ua = (await cari(a))!;
  const r1 = await masuk({ idToken: tok(a) });
  cek("akun lama: minta konfirmasi, belum masuk", r1.status === "need_confirm" && !r1.cookie && !(await punya(ua.id, "google")));
  cek("password salah ditolak", (await masuk({ idToken: tok(a), password: sandi.slice(1) })).status === "wrong_password" && !(await punya(ua.id, "google")));
  const r2 = await masuk({ idToken: tok(a), password: sandi });
  cek("password benar: masuk dan tersambung", r2.user?.email === a && r2.cookie.includes("session_token") && (await punya(ua.id, "google")));
  // Kunci akun Google = klaim `sub` (sejak 1.7 tidak ada di info.user) — salah ambil = akun tertukar
  const [tersambung] = await db.select({ id: account.accountId }).from(account).where(and(eq(account.userId, ua.id), eq(account.providerId, "google")));
  cek("sambungan memakai sub Google", tersambung?.id === `sub-${a}`);
  cek("password lama tetap berlaku", !!(await auth.api.signInEmail({ body: { email: a, password: sandi } })).user);
  cek("berikutnya langsung masuk", (await masuk({ idToken: tok(a) })).user?.email === a);

  await daftar(b);
  const ub = (await cari(b))!;
  const r3 = await masuk({ idToken: tok(b), reset: true });
  cek("tanpa password tidak ada jalan pintas", r3.status === "need_confirm" && !(await punya(ub.id, "google")) && (await punya(ub.id, "credential")));

  // Email di luar Gmail/Workspace: walau akunnya sudah "terverifikasi", identitas Google lain tidak disambung diam-diam
  const d = "tes-google-d@contoh.test";
  await daftar(d);
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, d));
  cek("email tak otoritatif tetap minta password", (await masuk({ idToken: tok(d) })).status === "need_confirm");

  // Pemulihan akun oleh pengurus (kode aktivasi) harus mencabut sambungan Google
  const [m] = await db.insert(members).values({ name: "TES-GOOGLE anggota", betterAuthUserId: ua.id }).returning({ id: members.id });
  const { code, linkId } = await issueActivationCode(m!.id, "tes");
  const tukar = await redeemActivationCode({ linkId, code, password: sandi + "-baru" });
  cek("kode aktivasi mencabut sambungan Google", tukar.ok && !(await punya(ua.id, "google")) && (await cari(a))!.emailVerified === false);
  cek("setelah itu Google minta password lagi", (await masuk({ idToken: tok(a) })).status === "need_confirm");

  // Endpoint bawaan Better Auth tidak boleh menjadi jalan pintas
  const c = "tes-google-c@contoh.test";
  await daftar(c);
  const uc = (await cari(c))!;
  const lewat = (email: string) => auth.api.signInSocial({ body: { provider: "google", requestSignUp: true, idToken: { token: tok(email) } } }).then(() => true, () => false);
  cek("endpoint bawaan tidak membuat akun baru", !(await lewat(baru)) && !(await cari(baru)));
  cek("endpoint bawaan tidak menyambung akun belum terverifikasi", !(await lewat(c)) && !(await punya(uc.id, "google")));
} finally {
  await db.delete(members).where(like(members.name, "TES-GOOGLE %"));
  await db.delete(user).where(like(user.email, "tes-google-%"));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
