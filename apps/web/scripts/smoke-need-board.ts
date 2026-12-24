// Uji papan kebutuhan (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-need-board.ts
import { eq, like, inArray, sql } from "drizzle-orm";
import { db, members, contacts, tenants, tenantMemberships, memberBusinesses, memberNeeds } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const b = await import("@/lib/need-board.server");
let gagal = 0;
const cek = (n: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${n}`); if (!ok) gagal++; };

const [t1] = await db.select().from(tenants).where(eq(tenants.slug, "pc-ikpm-jogjakarta"));
const [t2] = await db.select().from(tenants).where(eq(tenants.slug, "forcreator"));
const contactIds: string[] = [];
async function orang(nama: string, tenantId: string, kontak = true) {
  const [c] = await db.insert(contacts).values(kontak ? { whatsapp: "+628111111111", email: `${nama}@contoh.test` } : {}).returning({ id: contacts.id });
  contactIds.push(c!.id);
  const [m] = await db.insert(members).values({ name: `TES-PAPAN ${nama}`, contactId: c!.id }).returning({ id: members.id });
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: "admin" });
  return m!.id;
}
const kirim = { title: "Cari desain web", terms: ["Web Design"], showWhatsapp: true, showPhone: false, showEmail: false };
try {
  const pencari = await orang("pencari", t1!.id);
  const penyedia = await orang("penyedia", t1!.id);
  const luar = await orang("luar", t2!.id);
  const tanpa = await orang("tanpakontak", t1!.id, false);
  await db.insert(memberBusinesses).values({ memberId: penyedia, name: "TES-PAPAN studio", category: "Jasa", sector: "Teknologi & Informasi", offeredTags: ["Web Design"] });
  await db.insert(memberNeeds).values({ memberId: pencari, neededTags: ["Web Design"] });

  cek("bukan anggota tenant ditolak", !(await b.createPost(t1!.id, luar, kirim)).success);
  cek("tanpa kontak ditolak", !(await b.createPost(t1!.id, tanpa, kirim)).success);
  cek("tanpa istilah ditolak", !(await b.createPost(t1!.id, pencari, { ...kirim, terms: [] })).success);
  cek("judul pendek ditolak", !(await b.createPost(t1!.id, pencari, { ...kirim, title: "x" })).success);
  cek("kirim berhasil", (await b.createPost(t1!.id, pencari, kirim)).success);

  let post = (await b.listPosts(t1!.id, penyedia)).find((p) => p.ownerName === "TES-PAPAN pencari")!;
  cek("terlihat di tenant itu, hanya kontak yang dipilih", post.whatsapp === "+628111111111" && post.email === null);
  cek("tidak terlihat di tenant lain", !(await b.listPosts(t2!.id, luar)).some((p) => p.id === post.id));

  cek("tanda baru: penyedia melihat 1 kiriman", (await b.countNew(t1!.id, penyedia)).board === 1);
  cek("tanda baru: pencari melihat penyedia baru", (await b.countNew(t1!.id, pencari)).match >= 1);
  await db.insert(memberBusinesses).values({ memberId: luar, name: "TES-PAPAN luar", category: "Jasa", sector: "Teknologi & Informasi", offeredTags: ["Web Design"] });
  cek("anggota tenant lain tidak mendapat angka papan", (await b.countNew(t1!.id, luar)).board === 0);
  const kamus = async () => Number(Array.from((await db.execute(sql`SELECT count(*) AS n FROM public.ecosystem_terms WHERE name LIKE 'TES-SPAM%'`)) as unknown as { n: string }[])[0]!.n);
  await b.createPost(t1!.id, tanpa, { ...kirim, terms: Array.from({ length: 30 }, (_, i) => `TES-SPAM ${i}`) });
  cek("kiriman ditolak tidak menambah istilah kamus", (await kamus()) === 0);
  await b.markSeen(t1!.id, penyedia, "board");
  cek("setelah dibuka: hilang", (await b.countNew(t1!.id, penyedia)).board === 0);

  cek("orang lain tak bisa menutup", !(await b.changeOwnPost(t1!.id, penyedia, post.id, "close")).success);
  cek("tenant lain tak bisa menurunkan", !(await b.removePost(t2!.id, post.id)).success);
  cek("id ngawur ditolak", !(await b.removePost(t1!.id, "x")).success);
  await b.reportPost(t1!.id, penyedia, post.id); await b.reportPost(t1!.id, penyedia, post.id);
  await b.reportPost(t1!.id, pencari, post.id);
  post = (await b.listPosts(t1!.id, penyedia)).find((p) => p.id === post.id)!;
  cek("lapor sekali per orang, pemilik tak bisa lapor diri", post.reports === 1 && post.reportedByMe);

  const ring = (await b.getNeedSummary(t1!.id)).find((r) => r.term === "Web Design");
  cek("ringkasan: ada pencari dan penyedia", !!ring && ring.seekers >= 1 && ring.providers >= 1);

  for (let i = 0; i < 4; i++) await b.createPost(t1!.id, pencari, kirim);
  cek("maksimal 5 aktif", !(await b.createPost(t1!.id, pencari, kirim)).success);
  cek("tutup sendiri", (await b.changeOwnPost(t1!.id, pencari, post.id, "close")).success);
  cek("yang ditutup hilang dari orang lain", !(await b.listPosts(t1!.id, penyedia)).some((p) => p.id === post.id));
  cek("perpanjang/hidupkan lagi", (await b.changeOwnPost(t1!.id, pencari, post.id, "extend")).success);
  cek("pengurus menurunkan", (await b.removePost(t1!.id, post.id)).success);
  cek("yang diturunkan tak bisa dihidupkan pemilik", !(await b.changeOwnPost(t1!.id, pencari, post.id, "extend")).success);
  await db.update(tenantMemberships).set({ status: "alumni" }).where(eq(tenantMemberships.memberId, pencari));
  cek("pemilik bukan anggota lagi → kiriman hilang", !(await b.listPosts(t1!.id, penyedia)).some((p) => p.ownerName === "TES-PAPAN pencari"));
} finally {
  await db.delete(members).where(like(members.name, "TES-PAPAN %"));
  if (contactIds.length) await db.delete(contacts).where(inArray(contacts.id, contactIds));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
