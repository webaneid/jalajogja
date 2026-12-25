// Uji Program Sinergi (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-sinergi-program.ts
import { eq, inArray, like, and } from "drizzle-orm";
import {
  db, members, contacts, addresses, memberBusinesses, tenants, tenantMemberships, refRegencies, createTenantDb,
  sinergiPrograms, sinergiProgramInquiries,
} from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");
for (const k of Object.keys(process.env)) if (k.startsWith("SMTP_") || k.startsWith("RESEND")) delete process.env[k];

const lib = await import("@/lib/sinergi-program.server");
const SLUG = "pc-ikpm-jogjakarta", LAIN = "forcreator";
const pick = { id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType, name: tenants.name };
const [t1] = await db.select(pick).from(tenants).where(eq(tenants.slug, SLUG));
const [t2] = await db.select(pick).from(tenants).where(eq(tenants.slug, LAIN));
let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };
const made = { members: [] as string[], contacts: [] as string[], addresses: [] as string[] };
const td = createTenantDb(SLUG);

async function usaha(nama: string, tenantId: string, waPublic = false, lengkap = true) {
  const [c] = await db.insert(contacts).values({ whatsapp: "+628990001111", isWhatsappPublic: waPublic, email: `tes-program-${nama}@contoh.test` }).returning({ id: contacts.id });
  const [regency] = await db.select({ id: refRegencies.id }).from(refRegencies).limit(1);
  const [a] = await db.insert(addresses).values({ regencyId: regency!.id }).returning({ id: addresses.id });
  const [m] = await db.insert(members).values({ name: `TES-PROGRAM ${nama}`, contactId: c!.id }).returning({ id: members.id });
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: "admin", forumStatus: "active" });
  const [b] = await db.insert(memberBusinesses).values({
    memberId: m!.id, name: `Usaha ${nama}`, sector: "Kreatif", description: lengkap ? "Deskripsi uji" : null,
    logoUrl: "https://contoh.test/logo.webp", contactId: c!.id, addressId: a!.id,
  }).returning({ id: memberBusinesses.id });
  made.members.push(m!.id); made.contacts.push(c!.id); made.addresses.push(a!.id);
  return { memberId: m!.id, businessId: b!.id, contactId: c!.id };
}

const base = { excerpt: "uji", content: null, coverId: null };
try {
  const simpan = (extra: object) => lib.saveProgram(t1!, null, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "draft", categories: [{ name: "Kasur" }, { name: "Website" }], ...extra });
  cek("slug rute tetap ditolak", !(await simpan({ slug: "post" })).ok);
  cek("terbit tanpa kategori ditolak", !(await simpan({ status: "published", categories: [] })).ok);
  const dibuat = await simpan({});
  cek("program dibuat", dibuat.ok);
  if (!dibuat.ok) throw new Error(dibuat.error);
  const pid = dibuat.id;
  cek("slug kembar ditolak", !(await simpan({})).ok);
  cek("tenant lain tidak bisa mengubah", !(await lib.saveProgram(t2!, pid, { ...base, title: "x program", slug: "x-program", status: "draft", categories: [] })).ok);
  cek("tenant lain tidak bisa menghapus", !(await lib.deleteProgram(t2!, pid)).ok);
  const [kasur, web] = await lib.getCategories(pid);

  const lonceng = async () => (await td.db.select().from(td.schema.announcements).where(eq(td.schema.announcements.sourceId, pid))).length;
  cek("draf: belum ada lonceng", (await lonceng()) === 0);
  const terbit = () => lib.saveProgram(t1!, pid, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "published", categories: [{ id: kasur!.id, name: "Kasur" }, { id: web!.id, name: "Website" }] });

  const a = await usaha("a", t1!.id);              // nomor privat
  const b = await usaha("b", t1!.id, true);        // nomor publik
  const c = await usaha("c", t1!.id, false, false); // data kurang
  const x = await usaha("x", t2!.id);              // tenant lain

  const isi = (actor: Parameters<typeof lib.saveListing>[1], u: { businessId: string }, extra: object = {}, id: string | null = null) =>
    lib.saveListing(t1!, actor, id, { programId: pid, categoryId: kasur!.id, businessId: u.businessId, offer: "Kasur asrama siap kirim", ...extra });
  cek("anggota tidak bisa ikut program draf", !(await isi({ type: "member", memberId: a.memberId }, a, { consent: true })).ok);
  await terbit();
  cek("terbit: ada lonceng anggota", (await lonceng()) === 1);
  const { fetchProgramEntries } = await import("@/lib/sitemap-builder.server");
  const diSitemap = async () => (await fetchProgramEntries(SLUG, "https://x.test")).some((e) => e.loc === "https://x.test/tes-program-uji");
  cek("terbit: masuk sitemap", await diSitemap());
  const seoSimpan = (seo: object) => lib.saveProgram(t1!, pid, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "published", categories: [{ id: kasur!.id, name: "Kasur" }, { id: web!.id, name: "Website" }], seo });
  await seoSimpan({ metaTitle: "Judul SEO", robots: "noindex", canonicalUrl: "javascript:alert(1)", ogImageId: pid, asing: "x" });
  const seo = (await lib.getProgramById(t1!.id, pid))!.seo as Record<string, unknown>;
  cek("SEO tersimpan, nilai berbahaya/asing dibuang", seo.metaTitle === "Judul SEO" && seo.canonicalUrl === "" && seo.ogImageId === null && !("asing" in seo));
  cek("noindex: keluar dari sitemap", !(await diSitemap()));
  await seoSimpan({ robots: "index,follow" });

  cek("usaha tenant lain ditolak", !(await isi({ type: "admin" }, x)).ok);
  cek("data usaha kurang ditolak", !(await isi({ type: "admin" }, c)).ok);
  cek("anggota tidak bisa memakai usaha orang lain", !(await isi({ type: "member", memberId: a.memberId }, b, { consent: true })).ok);
  cek("anggota wajib menyetujui nomor", !(await isi({ type: "member", memberId: a.memberId }, a)).ok);
  cek("pengurus mengisikan", (await isi({ type: "admin" }, a, { consent: true })).ok && (await isi({ type: "admin" }, b)).ok);
  const semua = await lib.listListings(pid);
  const la = semua.find((l) => l.businessId === a.businessId)!, lb = semua.find((l) => l.businessId === b.businessId)!;
  cek("pengurus tidak bisa mewakili persetujuan nomor", !la.consent && !la.numberShown);
  cek("diisikan pengurus langsung tampil", la.status === "approved");
  let cards = await lib.publicCards(t1!, pid);
  cek("kartu publik: tombol hanya bila diizinkan", cards.length === 2 && !cards.find((k) => k.id === la.id)!.hasWa && cards.find((k) => k.id === lb.id)!.hasWa);
  cek("data kartu tanpa nomor", !JSON.stringify(cards).includes("8990001111"));
  cek("tautan WA: nomor privat tertutup", (await lib.whatsappTarget(t1!, la.id, true)) === null);
  cek("tautan WA: nomor publik terbuka", (await lib.whatsappTarget(t1!, lb.id, true))?.digits === "628990001111");
  cek("tautan WA membawa nama usaha", (await lib.whatsappTarget(t1!, lb.id, false))?.business === "Usaha b");
  await lib.whatsappTarget(t1!, lb.id, false);
  cek("klik dihitung sekali (bot tidak)", (await lib.listListings(pid)).find((l) => l.id === lb.id)!.clicks === 1);
  cek("tautan WA lewat tenant lain tertutup", (await lib.whatsappTarget(t2!, lb.id, true)) === null);

  const sayaA = { type: "member" as const, memberId: a.memberId };
  await isi(sayaA, a, { consent: true }, la.id);
  await db.update(contacts).set({ whatsapp: "+628990002222" }).where(eq(contacts.id, a.contactId));
  cek("nomor diganti: persetujuan lama tidak berlaku", (await lib.whatsappTarget(t1!, la.id, false)) === null
    && !(await lib.publicCards(t1!, pid)).find((k) => k.id === la.id)!.hasWa);
  await db.update(contacts).set({ whatsapp: "+628990001111" }).where(eq(contacts.id, a.contactId));
  cek("anggota menyetujui nomor tanpa mengubah isi: tetap tampil", (await isi(sayaA, a, { consent: true }, la.id)).ok
    && (await lib.listListings(pid)).find((l) => l.id === la.id)!.status === "approved" && !!(await lib.whatsappTarget(t1!, la.id, false)));
  await isi(sayaA, a, { consent: true, offer: "Penawaran baru yang berbeda" }, la.id);
  cards = await lib.publicCards(t1!, pid);
  cek("anggota mengubah isi: menunggu persetujuan lagi", !cards.some((k) => k.id === la.id) && (await lib.whatsappTarget(t1!, la.id, true)) === null);
  cek("anggota lain tidak bisa menghapus", !(await lib.removeListing(t1!, { type: "member", memberId: b.memberId }, la.id)).ok);
  cek("tenant lain tidak bisa menyetujui", !(await lib.moderateListing(t2!, la.id, "approved")).ok);
  await lib.moderateListing(t1!, la.id, "approved");

  // kebutuhan pengunjung
  const kirim = (extra: object = {}) => lib.createInquiry(t1!, { programSlug: "tes-program-uji", categoryId: kasur!.id, name: "Pondok Uji", whatsapp: "081234567890", message: "Butuh 100 kasur santri", ...extra });
  cek("kebutuhan tidak valid ditolak", !(await kirim({ whatsapp: "abc" })).ok && !(await kirim({ message: "x" })).ok && !(await kirim({ categoryId: pid })).ok && !(await kirim({ categoryId: "bukan-uuid" })).ok);
  cek("domain polos, email, huruf lebar ditolak", !(await kirim({ message: "cek bit.ly/abc sekarang" })).ok
    && !(await kirim({ message: "masuk situs-palsu.com/login ya" })).ok && !(await kirim({ message: "email saya a@b.co ya" })).ok
    && !(await kirim({ message: "masuk ｓｉｔｕｓ．ｃｏｍ sekarang" })).ok);
  cek("isian bukan teks ditolak", !(await kirim({ name: { a: 1 } as unknown as string })).ok);
  let jatah = 0;
  await lib.createInquiry(t1!, { programSlug: "tes-program-uji", categoryId: kasur!.id, name: "x", whatsapp: "081234567890", message: "Butuh 100 kasur santri" }, () => !++jatah);
  cek("salah isi tidak memotong jatah kirim", jatah === 0);
  cek("kebutuhan terkirim", (await kirim()).ok);
  cek("kebutuhan berisi tautan ditolak", !(await kirim({ message: "buka http://jahat.test sekarang" })).ok);
  await kirim({ message: "Butuh 100 bantal santri" }); await kirim({ message: "Butuh 100 lemari santri" }); await kirim({ message: "Butuh 100 meja santri" });
  cek("nomor sama dibatasi 3 per hari", !(await kirim({ message: "Butuh 100 kursi santri" })).ok);
  await db.delete(sinergiProgramInquiries).where(eq(sinergiProgramInquiries.programId, pid));
  await kirim();
  const jumlah = async () => (await db.select().from(sinergiProgramInquiries).where(eq(sinergiProgramInquiries.programId, pid))).length;
  const sebelum = await jumlah();
  cek("kiriman kembar tidak disimpan", (await kirim()).ok && (await jumlah()) === sebelum);
  const tanpa = await kirim({ categoryId: "", message: "Butuh layanan katering pondok" });
  cek("tanpa kategori tersimpan sebagai Lainnya", tanpa.ok && (await lib.listInquiries(pid)).some((q) => q.category === "Lainnya"));
  await db.delete(sinergiProgramInquiries).where(eq(sinergiProgramInquiries.programId, pid));
  const banyak = await Promise.all(Array.from({ length: 25 }, (_, i) => kirim({ whatsapp: `0812000000${String(i).padStart(2, "0")}`, message: `Banjir kiriman nomor ${i}` })));
  cek("banjir 25 kiriman serentak: berhenti di 10 per jam", banyak.filter((r) => r.ok).length === 10 && (await jumlah()) === 10);
  await db.delete(sinergiProgramInquiries).where(eq(sinergiProgramInquiries.programId, pid));
  await kirim();
  const [satu] = await lib.listInquiries(pid);
  cek("tenant lain tidak bisa menghapus kiriman", !(await lib.removeInquiry(t2!, satu!.id)).ok);
  cek("pengurus menghapus kiriman", (await lib.removeInquiry(t1!, satu!.id)).ok && (await lib.listInquiries(pid)).length === 0);
  await kirim({ message: "Butuh 100 kasur santri lagi" });
  await isi({ type: "admin" }, a, { categoryId: web!.id }, la.id);
  cek("kategori berpeserta tidak bisa dihapus", !(await lib.saveProgram(t1!, pid, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "published", categories: [{ id: kasur!.id, name: "Kasur" }] })).ok);
  cek("menukar nama kategori", (await lib.saveProgram(t1!, pid, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "published", categories: [{ id: kasur!.id, name: "Website" }, { id: web!.id, name: "Kasur" }] })).ok);

  await db.update(tenantMemberships).set({ status: "alumni" }).where(and(eq(tenantMemberships.memberId, b.memberId), eq(tenantMemberships.tenantId, t1!.id)));
  cek("bukan anggota lagi: kartu & tautan hilang", !(await lib.publicCards(t1!, pid)).some((k) => k.id === lb.id) && (await lib.whatsappTarget(t1!, lb.id, false)) === null);

  await lib.saveProgram(t1!, pid, { ...base, title: "TES PROGRAM Uji", slug: "tes-program-uji", status: "archived", categories: [{ id: kasur!.id, name: "Website" }, { id: web!.id, name: "Kasur" }] });
  cek("diarsipkan: halaman, tautan, lonceng hilang", !(await lib.getPublishedProgram(t1!.id, "tes-program-uji"))
    && (await lib.whatsappTarget(t1!, la.id, false)) === null && (await lonceng()) === 0);
  cek("hapus program", (await lib.deleteProgram(t1!, pid)).ok && (await db.select().from(sinergiProgramInquiries).where(eq(sinergiProgramInquiries.programId, pid))).length === 0);
} finally {
  await td.db.delete(td.schema.announcements).where(like(td.schema.announcements.title, "Program baru: TES PROGRAM%"));
  await db.delete(sinergiPrograms).where(like(sinergiPrograms.title, "TES PROGRAM%"));
  if (made.members.length) await db.delete(members).where(inArray(members.id, made.members));
  if (made.contacts.length) await db.delete(contacts).where(inArray(contacts.id, made.contacts));
  if (made.addresses.length) await db.delete(addresses).where(inArray(addresses.id, made.addresses));
}
console.log(gagal ? `\n${gagal} GAGAL` : "\nSEMUA LULUS");
process.exit(gagal ? 1 : 0);
