// Uji daftar dengan Google (DB LOKAL). Token dipalsukan: pemeriksaan tanda tangannya diganti stub.
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-google-register.ts
import { and, eq, like } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db, user, account, members, contacts, profiles, tenants, tenantMemberships, createTenantDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
process.env.GOOGLE_CLIENT_ID = "uji.apps.googleusercontent.com";

const { auth } = await import("@/lib/auth");
const { POST } = await import("@/app/api/akun/google-register/route");
const google = (await auth.$context).socialProviders.find((p) => p.id === "google");
if (google) google.idToken = { verify: async (t: string) => !t.endsWith(".palsu") };

const SLUG = "pc-ikpm-jogjakarta";
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const tok = (email: string, tail = "ok", extra: object = {}) =>
  `${b64({ alg: "RS256", kid: "x" })}.${b64({ sub: `sub-${email}`, email, email_verified: true, name: "Nama Google", ...extra })}.${tail}`;

let n = 0, gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
async function kirim(body: object, origin = "http://localhost") {
  const res = await POST(new NextRequest("http://localhost/api/akun/google-register", {
    method: "POST",
    headers: { "content-type": "application/json", origin, host: "localhost", "x-forwarded-for": `10.1.0.${++n}` },
    body: JSON.stringify(body),
  }));
  const data = await res.json() as { status?: string; user?: { email: string }; claim?: { name: string } | null };
  return { code: res.status, ...data, cookie: res.headers.get("set-cookie") ?? "" };
}
const cari = async (email: string) => (await db.select().from(user).where(eq(user.email, email)))[0];
const hp = () => `+62899${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const buatAnggota = async (nama: string, email: string, extra: { betterAuthUserId?: string; phone?: string } = {}) => {
  const [c] = await db.insert(contacts).values({ email, phone: extra.phone ?? null }).returning({ id: contacts.id });
  const [m] = await db.insert(members).values({ name: nama, contactId: c!.id, betterAuthUserId: extra.betterAuthUserId ?? null }).returning({ id: members.id });
  return { id: m!.id, contactId: c!.id };
};
const form = (email: string, extra: object = {}) =>
  ({ idToken: tok(email), path: "member", slug: SLUG, submit: true, name: "Isian", whatsapp: hp(), agreed: true, ...extra });
const gabung = async (memberId: string) =>
  (await db.select().from(tenantMemberships).innerJoin(tenants, eq(tenants.id, tenantMemberships.tenantId))
    .where(and(eq(tenantMemberships.memberId, memberId), eq(tenants.slug, SLUG)))).length === 1;

try {
  const lama = "tes-greg-lama@gmail.com", baru = "tes-greg-baru@gmail.com", umum = "tes-greg-umum@gmail.com";
  const luar = "tes-greg-luar@contoh.test", berakun = "tes-greg-berakun@gmail.com", ganda = "tes-greg-ganda@gmail.com";
  const nomorLama = hp();
  const m1 = await buatAnggota("TES-GREG Lama", lama.toUpperCase(), { phone: nomorLama });
  await buatAnggota("TES-GREG Luar", luar);
  const akun = await auth.api.signUpEmail({ body: { name: "Uji", email: "tes-greg-pemilik@gmail.com", password: crypto.randomUUID() } });
  const nomorAkun = hp();
  await buatAnggota("TES-GREG Berakun", berakun, { betterAuthUserId: akun.user.id, phone: nomorAkun });
  await buatAnggota("TES-GREG Ganda 1", ganda);
  await buatAnggota("TES-GREG Ganda 2", ganda);

  const jabat = "tes-greg-pengurus@gmail.com", polos = "tes-greg-polos@gmail.com";
  const m3 = await buatAnggota("TES-GREG Pengurus", jabat);
  const m4 = await buatAnggota("TES-GREG Polos", polos);
  const nomorTercatat = hp();
  await buatAnggota("TES-GREG Pemilik Nomor", "tes-greg-pemilik-nomor@contoh.test", { phone: nomorTercatat });
  const t = createTenantDb(SLUG);
  const [pengurus] = await t.db.select({ id: t.schema.users.id }).from(t.schema.users).limit(1);
  await t.db.insert(t.schema.tenantInvites).values({ memberId: m3.id, role: "bendahara", token: `tes-greg-${crypto.randomUUID()}`, expiresAt: new Date(Date.now() + 86_400_000), deliveryMethod: "manual", createdBy: pengurus!.id });
  cek("data pengurus tidak bisa diklaim", (await kirim(form(jabat, { claim: true }))).status === "member_protected" && !(await cari(jabat)));
  cek("nomor anggota belum berakun ditolak", (await kirim(form(umum, { path: "public", whatsapp: nomorTercatat }))).status === "phone_taken" && !(await cari(umum)));
  const nomorPolos = hp();
  await kirim(form(polos, { claim: true, whatsapp: nomorPolos }));
  const [c4] = await db.select().from(contacts).where(eq(contacts.id, m4.contactId));
  cek("klaim tanpa nomor lama: WA diisi", c4!.whatsapp === nomorPolos);

  const p1 = await kirim({ idToken: tok(lama), path: "member", slug: SLUG });
  cek("periksa: menemukan data lama", p1.status === "new" && p1.claim?.name === "TES-GREG Lama");
  cek("periksa tidak membuat akun", !(await cari(lama)));
  cek("token palsu ditolak", (await kirim({ ...form(lama, { claim: true }), idToken: tok(lama, "palsu") })).code === 401);
  cek("dari situs lain ditolak", (await kirim(form(lama, { claim: true }), "https://jahat.example")).code === 403);
  cek("tanpa persetujuan ditolak", (await kirim(form(lama, { claim: true, agreed: false }))).status === "consent" && !(await cari(lama)));

  const p2 = await kirim({ idToken: tok(luar), path: "member", slug: SLUG });
  cek("email bukan Gmail tidak ditawari klaim", p2.status === "new" && !p2.claim);
  cek("email bukan Gmail tidak bisa memaksa klaim", (await kirim(form(luar, { claim: true }))).status === "claim_gone" && !(await cari(luar)));
  cek("dua anggota ber-email sama tidak bisa diklaim", (await kirim(form(ganda, { claim: true }))).status === "claim_gone" && !(await cari(ganda)));
  cek("anggota yang sudah berakun diminta masuk", (await kirim(form(berakun))).status === "member_has_account" && !(await cari(berakun)));
  cek("nomor milik akun lain ditolak", (await kirim(form(baru, { whatsapp: nomorAkun }))).status === "phone_taken" && !(await cari(baru)));
  cek("nomor tidak sah ditolak", (await kirim(form(baru, { whatsapp: "123" }))).status === "phone" && !(await cari(baru)));
  cek("tenant tidak dikenal ditolak", (await kirim(form(baru, { slug: "tidak-ada" }))).status === "tenant" && !(await cari(baru)));

  const nomorBaru = hp();
  const k = await kirim(form(lama, { claim: true, name: "Nama Penyusup", whatsapp: nomorBaru }));
  const u1 = await cari(lama);
  const [a1] = await db.select().from(members).where(eq(members.id, m1.id));
  const [c1] = await db.select().from(contacts).where(eq(contacts.id, m1.contactId));
  cek("klaim: masuk dan tersambung", !!u1 && k.cookie.includes("session_token") && a1!.betterAuthUserId === u1.id);
  cek("klaim: nama dari data lama, nomor lama tidak ditimpa", a1!.name === "TES-GREG Lama" && c1!.phone === nomorLama && c1!.whatsapp === null);
  cek("klaim: bergabung ke tenant", await gabung(m1.id));
  cek("kirim ulang tidak membuat akun kedua", (await kirim(form(lama, { claim: true }))).status === "has_account");

  const d = await kirim(form(baru, { stambuk: "999999" }));
  const u2 = await cari(baru);
  const m2 = u2 ? (await db.select().from(members).where(eq(members.betterAuthUserId, u2.id)))[0] : undefined;
  cek("anggota baru dibuat dan bergabung", d.cookie.includes("session_token") && m2?.stambukNumber === "999999" && await gabung(m2.id));
  cek("anggota baru tanpa password", !!u2 && (await db.select().from(account).where(eq(account.userId, u2.id))).every((r) => r.providerId === "google"));

  const x = await kirim(form(umum, { path: "public" }));
  const u3 = await cari(umum);
  cek("akun umum dibuat", x.cookie.includes("session_token") && !!u3 && (await db.select().from(profiles).where(eq(profiles.betterAuthUserId, u3.id))).length === 1);
} finally {
  const td = createTenantDb(SLUG);
  await td.db.delete(td.schema.tenantInvites).where(like(td.schema.tenantInvites.token, "tes-greg-%"));
  const ids = (await db.select({ id: members.id, contactId: members.contactId }).from(members)
    .leftJoin(contacts, eq(contacts.id, members.contactId))
    .where(like(contacts.email, "%tes-greg-%")));
  const upper = (await db.select({ id: members.id, contactId: members.contactId }).from(members).where(like(members.name, "TES-GREG %")));
  for (const m of [...ids, ...upper]) {
    await db.delete(tenantMemberships).where(eq(tenantMemberships.memberId, m.id));
    await db.delete(members).where(eq(members.id, m.id));
    if (m.contactId) await db.delete(contacts).where(eq(contacts.id, m.contactId));
  }
  await db.delete(profiles).where(like(profiles.email, "tes-greg-%"));
  await db.delete(user).where(like(user.email, "tes-greg-%"));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
