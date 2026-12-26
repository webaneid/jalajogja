// Uji akun publik upgrade menjadi anggota (DB LOKAL). docs/rencana-akun-naik-anggota.md
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-akun-naik.ts
import { eq, inArray, like } from "drizzle-orm";
import { db, user, account, members, contacts, profiles, tenants, tenantMemberships, verification, createTenantDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const { upgradeToMember, getUpgradableProfile, findUpgradeCandidate } = await import("@/lib/upgrade-member.server");

const SLUG = "pc-ikpm-jogjakarta";
const tag = `uji-naik-${Date.now()}`;
const hp = () => `+62898${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
let n = 0, gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const { schema, db: tdb } = createTenantDb(SLUG);
const lain = (await db.select({ slug: tenants.slug }).from(tenants)).find((t) => t.slug !== SLUG)?.slug;
const lainT = lain ? createTenantDb(lain) : null;
const phones: string[] = [], contactIds: string[] = [];

async function buatAkun(phone = hp()) {
  const id = `${tag}-${++n}`, email = `${id}@contoh.test`;
  phones.push(phone);
  await db.insert(user).values({ id, name: "Akun Uji", email, emailVerified: false });
  const [p] = await db.insert(profiles).values({ name: "Akun Uji", email, phone, betterAuthUserId: id }).returning();
  return { id, email, profile: p! };
}
async function buatAnggota(extra: { phone?: string; email?: string; betterAuthUserId?: string }) {
  const [c] = await db.insert(contacts).values({ phone: extra.phone ?? null, email: extra.email ?? null }).returning({ id: contacts.id });
  contactIds.push(c!.id);
  const [m] = await db.insert(members).values({ name: "Anggota Lama", contactId: c!.id, betterAuthUserId: extra.betterAuthUserId ?? null }).returning({ id: members.id });
  return { id: m!.id, contactId: c!.id };
}
const tagihan = (t: ReturnType<typeof createTenantDb>, profileId: string) =>
  t.db.insert(t.schema.invoices).values({ invoiceNumber: `${tag}-${++n}`, sourceType: "manual", customerName: "Uji", subtotal: "1000", total: "1000", profileId }).returning({ id: t.schema.invoices.id });
const input = (extra: object = {}) => ({ slug: SLUG, agreed: true, name: "Nama Isian", stambuk: "", ...extra });
const anggotaDari = async (userId: string) => (await db.select().from(members).where(eq(members.betterAuthUserId, userId)))[0];

try {
  // 1. Anggota baru + riwayat pindah
  const a = await buatAkun();
  const [inv1] = await tagihan({ db: tdb, schema } as ReturnType<typeof createTenantDb>, a.profile.id);
  const inv2 = lainT ? (await tagihan(lainT, a.profile.id))[0] : null;
  const [ord] = await tdb.insert(schema.orders).values({ orderNumber: `${tag}-o`, customerName: "Uji", subtotal: "1000", total: "1000", profileId: a.profile.id }).returning({ id: schema.orders.id });
  const [tiket] = await tdb.insert(schema.invoiceItems).values({
    invoiceId: inv1!.id, itemType: "ticket", name: "Tiket", unitPrice: "1000", quantity: 1, total: "1000",
    description: JSON.stringify({ name: "Peserta", ownerMemberId: null, ownerProfileId: a.profile.id }),
  }).returning({ id: schema.invoiceItems.id });
  cek("tanpa persetujuan ditolak", !(await upgradeToMember(a.id, input({ agreed: false }))).ok);
  const r1 = await upgradeToMember(a.id, input());
  const m1 = await anggotaDari(a.id);
  cek("anggota baru dibuat", r1.ok && m1?.name === "Nama Isian");
  cek("akun publik dihapus", (await getUpgradableProfile(a.id)) === null && !(await db.select().from(profiles).where(eq(profiles.id, a.profile.id))).length);
  const [i1] = await tdb.select().from(schema.invoices).where(eq(schema.invoices.id, inv1!.id));
  cek("tagihan ikut pindah", i1!.memberId === m1?.id && i1!.profileId === null);
  if (inv2 && lainT) {
    const [i2] = await lainT.db.select().from(lainT.schema.invoices).where(eq(lainT.schema.invoices.id, inv2.id));
    cek("tagihan di tenant lain ikut pindah", i2!.memberId === m1?.id);
  }
  const [o] = await tdb.select().from(schema.orders).where(eq(schema.orders.id, ord!.id));
  cek("pesanan ikut pindah", o!.customerId === m1?.id && o!.profileId === null);
  const [it] = await tdb.select().from(schema.invoiceItems).where(eq(schema.invoiceItems.id, tiket!.id));
  const pemilikTiket = JSON.parse(it!.description!) as { ownerMemberId: string | null; ownerProfileId: string | null; name: string };
  cek("pemilik tiket belum lunas ikut pindah", pemilikTiket.ownerMemberId === m1?.id && pemilikTiket.ownerProfileId === null && pemilikTiket.name === "Peserta");
  cek("tergabung ke tenant", (await db.select().from(tenantMemberships).where(eq(tenantMemberships.memberId, m1!.id))).length === 1);
  cek("upgrade kedua ditolak", !(await upgradeToMember(a.id, input())).ok);

  // 2. Klaim data lama: tanpa bukti / bukti salah ditolak, tidak ada yang berubah
  const b = await buatAkun();
  const lama = await buatAnggota({ phone: b.profile.phone });
  const cand = await findUpgradeCandidate(b.profile, b.id);
  cek("data lama bernomor sama terdeteksi", cand.kind === "claim" && cand.memberId === lama.id && !cand.byGoogle);
  cek("tidak boleh membuat data ganda", !(await upgradeToMember(b.id, input())).ok);
  cek("klaim tanpa bukti ditolak", !(await upgradeToMember(b.id, input({ claimMemberId: lama.id }))).ok);
  cek("klaim bukti palsu ditolak", !(await upgradeToMember(b.id, input({ claimMemberId: lama.id, claimToken: "palsu" }))).ok);
  cek("gagal tidak meninggalkan perubahan", !(await anggotaDari(b.id)) && !!(await getUpgradableProfile(b.id)));
  await db.insert(verification).values({ id: `${tag}-v`, identifier: `claim-member:${tag}-t`, value: lama.id, expiresAt: new Date(Date.now() + 60_000) });
  const r2 = await upgradeToMember(b.id, input({ claimMemberId: lama.id, claimToken: `${tag}-t` }));
  const m2 = await anggotaDari(b.id);
  const [c2] = await db.select().from(contacts).where(eq(contacts.id, lama.contactId));
  cek("klaim dengan bukti berhasil, nama lama tetap", r2.ok && m2?.id === lama.id && m2.name === "Anggota Lama");
  cek("kontak kosong diisi dari akun", c2!.email === b.email && c2!.whatsapp === b.profile.phone);

  // 3. Data milik akun lain
  const c = await buatAkun(), pemilik = await buatAkun();
  const punya = await buatAnggota({ betterAuthUserId: pemilik.id });
  cek("data berakun tidak bisa diklaim", !(await upgradeToMember(c.id, input({ claimMemberId: punya.id, claimToken: "x" }))).ok);

  // 4. Email Google: cocok → tanpa OTP; email hanya diketik → tetap butuh OTP
  const d = await buatAkun();
  d.email = `${tag}-d@gmail.com`;
  await db.update(user).set({ email: d.email }).where(eq(user.id, d.id));
  const lewatEmail = await buatAnggota({ email: d.email });
  cek("email ketikan tidak cukup", !(await upgradeToMember(d.id, input({ claimMemberId: lewatEmail.id }))).ok);
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, d.id));
  await db.insert(account).values({ id: `${tag}-acc`, accountId: `${tag}-g`, providerId: "google", userId: d.id, createdAt: new Date(), updatedAt: new Date() });
  cek("email Google yang sama cukup", (await upgradeToMember(d.id, input({ claimMemberId: lewatEmail.id }))).ok);

  // Google dengan email di luar Gmail: kepemilikan alamat tidak dijamin → tetap OTP
  const e = await buatAkun();
  const alamatLain = `${tag}-e@perusahaan.test`;
  await db.update(user).set({ email: alamatLain, emailVerified: true }).where(eq(user.id, e.id));
  await db.insert(account).values({ id: `${tag}-acc-e`, accountId: `${tag}-g-e`, providerId: "google", userId: e.id, createdAt: new Date(), updatedAt: new Date() });
  const bukanGmail = await buatAnggota({ email: alamatLain });
  cek("Google non-Gmail tidak cukup", !(await upgradeToMember(e.id, input({ claimMemberId: bukanGmail.id }))).ok);
} finally {
  const akun = (await db.select({ id: user.id }).from(user).where(like(user.id, `${tag}%`))).map((u) => u.id);
  for (const t of [createTenantDb(SLUG), lainT]) {
    if (!t) continue;
    await t.db.delete(t.schema.invoices).where(like(t.schema.invoices.invoiceNumber, `${tag}%`));
    await t.db.delete(t.schema.orders).where(like(t.schema.orders.orderNumber, `${tag}%`));
  }
  const milik = akun.length ? await db.select({ id: members.id, contactId: members.contactId }).from(members).where(inArray(members.betterAuthUserId, akun)) : [];
  const lewatKontak = contactIds.length ? await db.select({ id: members.id, contactId: members.contactId }).from(members).where(inArray(members.contactId, contactIds)) : [];
  const semua = [...milik, ...lewatKontak];
  if (semua.length) await db.delete(members).where(inArray(members.id, semua.map((m) => m.id)));
  const kontak = [...contactIds, ...semua.map((m) => m.contactId).filter((v): v is string => !!v)];
  if (kontak.length) await db.delete(contacts).where(inArray(contacts.id, kontak));
  if (phones.length) await db.delete(profiles).where(inArray(profiles.phone, phones));
  await db.delete(verification).where(like(verification.id, `${tag}%`));
  if (akun.length) await db.delete(user).where(inArray(user.id, akun));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
