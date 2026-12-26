// Uji papan kebutuhan (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-need-board.ts
import { eq, like, inArray } from "drizzle-orm";
import { db, members, contacts, tenants, tenantMemberships, memberBusinesses, memberProfessionals } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const b = await import("@/lib/need-board.server");
const { getTenantNeeds } = await import("@/lib/sinergi.server");
let gagal = 0;
const cek = (n: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${n}`); if (!ok) gagal++; };

const [t1] = await db.select().from(tenants).where(eq(tenants.slug, "pc-ikpm-jogjakarta"));
const [t2] = await db.select().from(tenants).where(eq(tenants.slug, "forcreator"));
const contactIds: string[] = [];
async function orang(nama: string, tenantId: string) {
  const [c] = await db.insert(contacts).values({ whatsapp: "+628111111111", email: `${nama}@contoh.test` }).returning({ id: contacts.id });
  contactIds.push(c!.id);
  const [m] = await db.insert(members).values({ name: `TES-PAPAN ${nama}`, contactId: c!.id }).returning({ id: members.id });
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: "admin" });
  return m!.id;
}
try {
  const pencari = await orang("pencari", t1!.id);
  const penyedia = await orang("penyedia", t1!.id);
  const luar = await orang("luar", t2!.id);
  await db.insert(memberBusinesses).values({ memberId: penyedia, name: "TES-PAPAN studio", category: "Jasa", sector: "Teknologi & Informasi", offeredTags: ["Web Design"] });
  await db.insert(memberBusinesses).values({ memberId: pencari, name: "TES-PAPAN warung", neededTags: ["Web Design"] });
  // Kebutuhan profesional tanpa jasa = data internal
  await db.insert(memberProfessionals).values({ memberId: pencari, professionCategory: "Lainnya", professionType: "y", offersService: false, neededTags: ["TES-PAPAN rahasia"] });

  cek("tanda baru: penyedia melihat 1 kebutuhan", (await b.countNew(t1!.id, penyedia)).board === 1);
  cek("tanda baru: pencari melihat penyedia baru", (await b.countNew(t1!.id, pencari)).match >= 1);
  await db.insert(memberBusinesses).values({ memberId: luar, name: "TES-PAPAN luar", category: "Jasa", sector: "Teknologi & Informasi", offeredTags: ["Web Design"] });
  cek("anggota tenant lain tidak mendapat angka papan", (await b.countNew(t1!.id, luar)).board === 0);
  await b.markSeen(t1!.id, penyedia, "board");
  cek("setelah dibuka: hilang", (await b.countNew(t1!.id, penyedia)).board === 0);

  const semua = await b.getNeedSummary(t1!.id);
  const ring = semua.find((r) => r.term === "Web Design");
  cek("ringkasan: ada pencari dan penyedia", !!ring && ring.seekers >= 1 && ring.providers >= 1);
  cek("kebutuhan tanpa jasa tidak masuk ringkasan", !semua.some((r) => r.term === "TES-PAPAN rahasia"));
  const papan = await getTenantNeeds(t1!.id, pencari, { usaha: true, profesional: true, pesantren: true });
  cek("papan: kebutuhan tanpa jasa tidak tampil", !papan.some((c) => c.terms.includes("TES-PAPAN rahasia")));
} finally {
  await db.delete(members).where(like(members.name, "TES-PAPAN %"));
  if (contactIds.length) await db.delete(contacts).where(inArray(contacts.id, contactIds));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
