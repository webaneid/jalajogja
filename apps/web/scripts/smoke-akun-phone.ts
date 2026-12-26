// Uji keamanan akun lewat nomor HP (DB LOKAL). docs/audit-akun-2026-12.md § 8.
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-akun-phone.ts
import { eq, inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db, user, members, contacts, profiles, otpTokens } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
process.env.WHATSAPP_SERVICE_URL = ""; // jangan kirim apa pun

const { findUserByPhone } = await import("@/lib/find-user-by-phone");
const register = (await import("@/app/api/akun/register/route")).POST;
const sendOtp = (await import("@/app/api/akun/send-otp/route")).POST;
const verifyOtp = (await import("@/app/api/akun/verify-otp/route")).POST;

const SLUG = "pc-ikpm-jogjakarta";
const tag = `uji-hp-${Date.now()}`;
const hp = () => `+62899${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
let n = 0, gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const panggil = async (fn: (r: NextRequest) => Promise<Response>, body: object) =>
  (await fn(new NextRequest("http://localhost/x", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.2.0.${++n}` },
    body: JSON.stringify(body),
  }))).status;

const userIds: string[] = [], memberIds: string[] = [], contactIds: string[] = [], phones: string[] = [];
const buatUser = async (nama: string) => {
  const id = `${tag}-${nama}`;
  await db.insert(user).values({ id, name: nama, email: `${id}@contoh.test`, emailVerified: false });
  userIds.push(id);
  return id;
};
const buatAnggota = async (phone: string, betterAuthUserId: string | null) => {
  const [c] = await db.insert(contacts).values({ phone }).returning({ id: contacts.id });
  contactIds.push(c!.id);
  const [m] = await db.insert(members).values({ name: "Anggota Uji", contactId: c!.id, betterAuthUserId }).returning({ id: members.id });
  memberIds.push(m!.id);
};
const daftar = (path: "public" | "member", phone: string) => panggil(register, {
  path, phone, name: "Penyusup", email: `${tag}-${n}@contoh.test`, password: crypto.randomUUID(), tenantSlug: SLUG,
});

try {
  const sendiri = hp(), ganda = hp(), tanpaAkun = hp(), otpHp = hp(), tebakHp = hp();
  phones.push(sendiri, ganda, tanpaAkun, otpHp, tebakHp);

  const a = await buatUser("anggota");
  await buatAnggota(sendiri, a);
  cek("nomor milik satu akun dikenali", await findUserByPhone(sendiri) === a);

  const b = await buatUser("korban"), c = await buatUser("penyusup");
  await buatAnggota(ganda, b);
  await db.insert(profiles).values({ name: "Penyusup", email: `${c}@contoh.test`, phone: ganda, betterAuthUserId: c });
  cek("nomor di dua akun tidak dipakai masuk/reset", await findUserByPhone(ganda) === null);

  await buatAnggota(tanpaAkun, null);
  cek("daftar publik dengan nomor anggota ditolak", await daftar("public", tanpaAkun) === 409);
  cek("daftar anggota baru dengan nomor anggota ditolak", await daftar("member", tanpaAkun) === 409);

  const kirim: number[] = [];
  for (let i = 0; i < 4; i++) kirim.push(await panggil(sendOtp, { phone: otpHp, type: "register", slug: SLUG }));
  cek(`permintaan OTP ke-4 ditolak (${kirim.join(",")})`, kirim[3] === 429 && kirim[2] !== 429);

  // Kode klaim untuk satu anggota tidak boleh dipakai mengklaim anggota lain bernomor sama
  const bersama = hp(); phones.push(bersama);
  await buatAnggota(bersama, null);
  await buatAnggota(bersama, null);
  const [miliknya, korban] = memberIds.slice(-2);
  await panggil(sendOtp, { type: "register", slug: SLUG, claimMemberId: miliknya });
  const [kode] = await db.select().from(otpTokens).where(eq(otpTokens.phone, bersama));
  cek("kode klaim ditolak untuk anggota lain", await panggil(verifyOtp, { code: kode!.code, type: "register", slug: SLUG, claimMemberId: korban }) !== 200);
  cek("kode klaim diterima untuk anggota yang dituju", await panggil(verifyOtp, { code: kode!.code, type: "register", slug: SLUG, claimMemberId: miliknya }) === 200);

  // Kode checkout hanya berlaku di tenant yang memintanya
  const lintas = hp(); phones.push(lintas);
  await db.insert(otpTokens).values({ phone: lintas, code: "123456", type: "checkout_verify", slug: SLUG, expiresAt: new Date(Date.now() + 60_000) });
  cek("kode checkout ditolak di tenant lain", await panggil(verifyOtp, { phone: lintas, code: "123456", type: "checkout_verify", slug: "tenant-lain" }) === 400);

  const tebak: number[] = [];
  for (let i = 0; i < 6; i++) tebak.push(await panggil(verifyOtp, { phone: tebakHp, code: "000000", type: "reset_password", slug: SLUG }));
  cek(`tebakan OTP ke-6 ditolak (${tebak.join(",")})`, tebak[5] === 429 && tebak[4] !== 429);
} finally {
  await db.delete(otpTokens).where(inArray(otpTokens.phone, phones));
  await db.delete(profiles).where(inArray(profiles.phone, phones));
  const baru = await db.select({ id: members.id, contactId: members.contactId }).from(members)
    .innerJoin(contacts, eq(contacts.id, members.contactId)).where(inArray(contacts.phone, phones));
  const semua = [...memberIds, ...baru.map((m) => m.id)];
  if (semua.length) await db.delete(members).where(inArray(members.id, semua));
  await db.delete(contacts).where(inArray(contacts.phone, phones));
  const akun = await db.select({ id: user.id, email: user.email }).from(user);
  const hapus = akun.filter((u) => u.id.startsWith(tag) || u.email.startsWith(tag)).map((u) => u.id);
  if (hapus.length) await db.delete(user).where(inArray(user.id, hapus));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
