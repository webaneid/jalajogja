// Uji pengumuman (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-announcements.ts
import { eq, inArray, like, sql } from "drizzle-orm";
import { db, user, members, tenants, tenantMemberships, createTenantDb, createTenantSchemaInDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const lib = await import("@/lib/announcements.server");
const rules = await import("@/lib/announcement-rules");

const SLUG = "pc-ikpm-jogjakarta", LAIN = "forcreator";
const [t1] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType }).from(tenants).where(eq(tenants.slug, SLUG));
const [t2] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType }).from(tenants).where(eq(tenants.slug, LAIN));
let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const td = createTenantDb(SLUG);
const a = td.schema.announcements;
const userIds: string[] = [], memberIds: string[] = [];

async function orang(nama: string, tenantId: string | null, status: "active" | "alumni" = "active") {
  const id = `tes-umum-${nama}-${crypto.randomUUID().slice(0, 8)}`;
  await db.insert(user).values({ id, name: "Uji", email: `${id}@contoh.test`, emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
  userIds.push(id);
  if (tenantId) {
    const [m] = await db.insert(members).values({ name: `TES-UMUM ${nama}`, betterAuthUserId: id }).returning({ id: members.id });
    memberIds.push(m!.id);
    await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status, registeredVia: "self", forumStatus: "active" });
  }
  return id;
}

async function buat(judul: string, extra: Partial<typeof a.$inferInsert> = {}) {
  const [row] = await td.db.insert(a).values({
    slug: `tes-umum-${judul}`, title: `TES-UMUM ${judul}`, status: "published", publishedAt: new Date(Date.now() - 60_000), ...extra,
  }).returning({ id: a.id });
  return row!.id;
}
const judulTerlihat = async (userId: string | null) => {
  const viewer = await lib.resolveViewer(t1!, userId);
  return (await lib.listAnnouncements(SLUG, viewer, 100)).map((i) => i.title).filter((t) => t.startsWith("TES-UMUM")).map((t) => t.slice(9)).sort().join(",");
};

try {
  const anggota = await orang("anggota", t1!.id);
  const alumni = await orang("alumni", t1!.id, "alumni");
  const tetangga = await orang("tetangga", t2!.id);
  const publik = await orang("publik", null);
  const [staf] = await td.db.select({ userId: td.schema.users.betterAuthUserId }).from(td.schema.users).limit(1);

  const publikId = await buat("publik", { audience: "public" });
  const khususId = await buat("khusus", { audience: "members" });
  await buat("draf", { audience: "public", status: "draft" });
  await buat("lewat", { audience: "public", expiresAt: new Date(Date.now() - 1000) });
  await buat("nanti", { audience: "public", publishedAt: new Date(Date.now() + 86_400_000) });

  cek("pengunjung: hanya publik", (await judulTerlihat(null)) === "publik");
  cek("akun bukan anggota: hanya publik", (await judulTerlihat(publik)) === "publik");
  cek("anggota organisasi lain: hanya publik", (await judulTerlihat(tetangga)) === "publik");
  cek("alumni (bukan anggota): hanya publik", (await judulTerlihat(alumni)) === "publik");
  cek("anggota: publik + khusus", (await judulTerlihat(anggota)) === "khusus,publik");
  cek("pengurus: publik + khusus", (await judulTerlihat(staf!.userId)) === "khusus,publik");

  const tamu = await lib.resolveViewer(t1!, null);
  cek("baca langsung: khusus tidak terbuka untuk pengunjung", (await lib.getAnnouncement(SLUG, "tes-umum-khusus", tamu)) === null);
  cek("baca langsung: lewat batas & draf tertutup",
    (await lib.getAnnouncement(SLUG, "tes-umum-lewat", tamu)) === null && (await lib.getAnnouncement(SLUG, "tes-umum-draf", tamu)) === null);
  cek("baca langsung: publik terbuka", !!(await lib.getAnnouncement(SLUG, "tes-umum-publik", tamu)));
  const diTetangga = await lib.listAnnouncements(LAIN, await lib.resolveViewer(t2!, null), 100);
  cek("tidak bocor ke tenant lain", !diTetangga.some((i) => i.title.startsWith("TES-UMUM")));

  // status baca
  const vAnggota = await lib.resolveViewer(t1!, anggota);
  const belum = async () => (await lib.listAnnouncements(SLUG, vAnggota, 100)).filter((i) => i.title.startsWith("TES-UMUM") && !i.read).length;
  cek("awalnya belum dibaca", (await belum()) === 2);
  await lib.markRead(SLUG, vAnggota, [publikId, khususId]);
  await lib.markRead(SLUG, vAnggota, [publikId]); // dua kali tidak error
  cek("sesudah ditandai terbaca", (await belum()) === 0);
  await lib.markRead(SLUG, await lib.resolveViewer(t1!, publik), [khususId]);
  const reads = await td.db.select().from(td.schema.announcementReads).where(eq(td.schema.announcementReads.userId, publik));
  cek("tidak bisa menandai yang tidak terlihat", reads.length === 0);

  // mesin untuk modul lain
  const sumber = { source: "tes_umum", sourceId: "p1", title: "TES-UMUM otomatis", linkPath: "/program/tes" };
  await lib.publishSourceAnnouncement(SLUG, sumber);
  await lib.publishSourceAnnouncement(SLUG, { ...sumber, title: "TES-UMUM otomatis2" });
  const otomatis = (await lib.listAnnouncements(SLUG, vAnggota, 100)).filter((i) => i.title.startsWith("TES-UMUM otomatis"));
  cek("mesin: satu baris walau terbit dua kali, tautan benar", otomatis.length === 1 && otomatis[0]!.title.endsWith("2") && otomatis[0]!.path === "/program/tes");
  let ditolak = 0;
  for (const linkPath of ["https://jahat.test", "//jahat.test", "javascript:alert(1)"])
    await lib.publishSourceAnnouncement(SLUG, { ...sumber, linkPath }).catch(() => ditolak++);
  cek("mesin: tautan luar ditolak", ditolak === 3);
  await lib.removeSourceAnnouncement(SLUG, "tes_umum", "p1");
  cek("mesin: ditarik", !(await judulTerlihat(anggota)).includes("otomatis"));

  // izin
  const u = (role: string, id = "u1", pengumuman?: string) => ({ id, role, customRole: pengumuman ? { permissions: { pengumuman } } : null });
  const milik = { authorId: "u1", urgency: "normal", source: null };
  const orangLain = { ...milik, authorId: "u2" };
  cek("urgent hanya ketua/sekretaris/owner", rules.canPublishUrgent(u("sekretaris")) && rules.canPublishUrgent(u("owner"))
    && !rules.canPublishUrgent(u("bendahara")) && !rules.canPublishUrgent(u("custom", "u1", "full")));
  cek("bendahara: hanya milik sendiri", rules.canModifyAnnouncement(u("bendahara"), milik) && rules.canRemoveAnnouncement(u("bendahara"), milik)
    && !rules.canModifyAnnouncement(u("bendahara"), orangLain) && !rules.canRemoveAnnouncement(u("bendahara"), orangLain));
  cek("bendahara tidak bisa menyentuh urgent", !rules.canModifyAnnouncement(u("bendahara"), { ...milik, urgency: "urgent" }));
  cek("peran edit: ubah semua, tanpa hapus", rules.canModifyAnnouncement(u("custom", "u1", "edit"), orangLain) && !rules.canRemoveAnnouncement(u("custom", "u1", "edit"), milik));
  cek("peran lihat & tanpa izin: tidak bisa apa-apa", !rules.canModifyAnnouncement(u("custom", "u1", "read"), milik) && !rules.canModifyAnnouncement(u("custom"), milik));
  cek("otomatis tidak bisa diubah siapa pun", !rules.canModifyAnnouncement(u("owner"), { ...milik, source: "x" }) && !rules.canRemoveAnnouncement(u("owner"), { ...milik, source: "x" }));

  // sematan bergaya dibuang, sematan polos tetap
  const doc = (html: string) => JSON.stringify({ type: "doc", content: [{ type: "embedBlock", attrs: { url: "https://contoh.test/v", html } }] });
  const jahat = '<div style="position:fixed;inset:0"><a href="https://jahat.test">Masuk ulang</a></div>';
  cek("sematan bergaya dibuang", !lib.withoutStyledEmbeds(doc(jahat))!.includes("jahat.test")
    && !lib.withoutStyledEmbeds(doc('<a CLASS ="fixed inset-0" href="https://jahat.test">x</a>'))!.includes("jahat.test"));
  cek("sematan polos tetap", lib.withoutStyledEmbeds(doc('<iframe src="https://www.youtube.com/embed/abc"></iframe>'))!.includes("youtube.com"));

  // tenant baru ikut punya tabel
  await createTenantSchemaInDb(db as never, "tesumum");
  await createTenantDb("tesumum").db.select().from(createTenantDb("tesumum").schema.announcements);
  cek("tenant baru: tabel dibuat", true);
} finally {
  await db.execute(sql.raw('DROP SCHEMA IF EXISTS "tenant_tesumum" CASCADE')); // dibuat oleh skrip ini
  await td.db.delete(a).where(like(a.slug, "tes-umum-%"));
  await td.db.delete(a).where(eq(a.source, "tes_umum"));
  if (memberIds.length) await db.delete(members).where(inArray(members.id, memberIds));
  if (userIds.length) await db.delete(user).where(inArray(user.id, userIds));
}
console.log(gagal ? `\n${gagal} GAGAL` : "\nSEMUA LULUS");
process.exit(gagal ? 1 : 0);
