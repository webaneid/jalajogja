// Uji filter "Data Belum Lengkap" (DB LOKAL): hasil massal harus sama dengan aturan per anggota.
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-incomplete.ts
import { eq, and, like, inArray } from "drizzle-orm";
import { db, tenants, members, contacts, addresses, refProfessions, refIkpmCabang, tenantMemberships } from "@jalajogja/db";
import { getIncompleteMemberIds } from "@/lib/member-incomplete.server";
import { checkMemberEligibility } from "@/lib/member-eligibility";

// DB produksi juga di localhost (nama "jalakarta"), jadi nama host saja tidak cukup
const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const semuaTenant = await db.select({ id: tenants.id, slug: tenants.slug }).from(tenants);
const tenant = semuaTenant.find((t) => t.slug === "pc-ikpm-jogjakarta")!;
const lain = semuaTenant.find((t) => t.id !== tenant.id)!;
const [profesi] = await db.select({ id: refProfessions.id }).from(refProfessions).limit(1);
const [cabang] = await db.select({ id: refIkpmCabang.id }).from(refIkpmCabang).limit(1);

const contactIds: string[] = [];
const addressIds: string[] = [];
async function buat(nama: string, ubah: Record<string, unknown> = {}, kontak: Record<string, unknown> = {}, tenantId = tenant.id, status: "active" | "inactive" = "active") {
  const [c] = await db.insert(contacts).values({ phone: "+628111", whatsapp: "+628111", email: "a@b.test", ...kontak }).returning({ id: contacts.id });
  const [a] = await db.insert(addresses).values({}).returning({ id: addresses.id });
  contactIds.push(c!.id); addressIds.push(a!.id);
  const [m] = await db.insert(members).values({
    name: `TES-LENGKAP ${nama}`, gender: "male", birthDate: "1990-01-01", graduationYear: 2008,
    professionId: profesi!.id, waliSantri: "bukan", primaryCabangRefId: cabang!.id, domicileStatus: "permanent",
    homeAddressId: a!.id, contactId: c!.id, ...ubah,
  }).returning({ id: members.id });
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status, registeredVia: "admin" });
  return m!.id;
}

try {
  const lengkap = await buat("lengkap");
  const tanpaEmail = await buat("tanpa email", {}, { email: null });
  const emailKosong = await buat("email kosong", {}, { email: "" });
  const tanpaKontak = await buat("tanpa kontak", { contactId: null });
  const tanpaAlamat = await buat("tanpa alamat", { homeAddressId: null });
  const periode = await buat("1999 tanpa periode", { graduationYear: 1999 });
  const nonaktif = await buat("nonaktif", { gender: null }, {}, tenant.id, "inactive");
  const tenantLain = await buat("tenant lain", { gender: null }, {}, lain.id);

  const ids = new Set(await getIncompleteMemberIds(tenant.id));
  cek("data lengkap tidak ikut", !ids.has(lengkap));
  for (const [n, id] of Object.entries({ tanpaEmail, emailKosong, tanpaKontak, tanpaAlamat, periode })) cek(`${n} ikut`, ids.has(id));
  cek("status nonaktif tidak ikut", !ids.has(nonaktif));
  cek("anggota tenant lain tidak ikut", !ids.has(tenantLain));

  const aktif = await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, tenant.id), eq(tenantMemberships.status, "active")));
  let beda = 0;
  for (const { id } of aktif) if ((await checkMemberEligibility(id, [])).eligible === ids.has(id)) beda++;
  cek(`sama dengan aturan per anggota (${aktif.length} anggota)`, beda === 0);
} finally {
  await db.delete(members).where(like(members.name, "TES-LENGKAP %"));
  if (contactIds.length) await db.delete(contacts).where(inArray(contacts.id, contactIds));
  if (addressIds.length) await db.delete(addresses).where(inArray(addresses.id, addressIds));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
