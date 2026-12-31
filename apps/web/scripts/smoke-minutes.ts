// Uji notulensi (DB LOKAL). Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-minutes.ts
import { eq, inArray } from "drizzle-orm";
import { db, members, tenants, tenantMemberships, createTenantDb } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const lib = await import("@/lib/minutes.server");
const { getPermission } = await import("@/lib/permissions");

const SLUG = "pc-ikpm-jogjakarta", LAIN = "forcreator";
const [t1] = await db.select().from(tenants).where(eq(tenants.slug, SLUG));
const [t2] = await db.select().from(tenants).where(eq(tenants.slug, LAIN));
const { db: tdb, schema } = createTenantDb(SLUG);
let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const [akun] = await tdb.select().from(schema.users).limit(1);
const termIds: string[] = [];
const memberIds: string[] = [], officerIds: string[] = [], minutesIds: string[] = [];
async function anggota(nama: string, tenantId: string) {
  const [m] = await db.insert(members).values({ name: `TES-NOTULEN ${nama}` }).returning({ id: members.id });
  memberIds.push(m!.id);
  await db.insert(tenantMemberships).values({ tenantId, memberId: m!.id, status: "active", registeredVia: "self", forumStatus: "active" });
  return m!.id;
}
const acc = (extra: Partial<Parameters<typeof lib.saveMinutes>[1]> = {}) => ({
  tenant: t1!, userId: akun!.betterAuthUserId,
  tenantUser: { id: akun!.id, role: "owner", memberId: null, customRoleId: null, customRole: null },
  canWrite: true, canDelete: true, ownOnly: false, ...extra,
});

try {
  const ketua = await anggota("Ketua", t1!.id), peserta = await anggota("Peserta", t1!.id), luar = await anggota("Luar", t2!.id);
  // Hanya boleh ada satu periode aktif: pakai yang sudah ada bila ada
  async function periode(status: "active" | "draft") {
    const t = schema.officerTerms;
    if (status === "active") {
      const [ada] = await tdb.select({ id: t.id, start: t.startDate }).from(t).where(eq(t.status, "active")).limit(1);
      if (ada) return ada;
    }
    const [baru] = await tdb.insert(t).values({ name: "TES-NOTULEN", startDate: "2026-01-01", status }).returning({ id: t.id, start: t.startDate });
    termIds.push(baru!.id);
    return baru!;
  }
  async function pengurus(memberId: string, status: "active" | "draft") {
    const term = await periode(status);
    const [o] = await tdb.insert(schema.officers)
      .values({ memberId, position: "Ketua", periodStart: term.start, termId: term.id }).returning({ id: schema.officers.id });
    officerIds.push(o!.id);
    return o!;
  }
  const officer = await pengurus(ketua, "active"), draf = await pengurus(peserta, "draft");

  const input = {
    title: "TES-NOTULEN Rapat", meetingType: "Rapat Pengurus", meetingDate: "2026-12-01", startTime: "09:00", endTime: "11:00",
    location: "Sekretariat", audience: "", leaderOfficerId: officer.id,
    attendees: [{ kind: "member" as const, id: peserta, name: "NAMA PALSU", note: "x", status: "hadir" as const }],
    agendas: [{ title: "Agenda 1", discussion: "Bahas", decisions: "- Setuju\nLanjut", tasks: [] }],
    nextMeeting: "", story: "", photoIds: [], docUrl: "",
  };

  cek("peserta tenant lain ditolak", !(await lib.saveMinutes(SLUG, acc(), null, { ...input, attendees: [{ ...input.attendees[0]!, id: luar }] })).success);
  cek("pimpinan bukan pengurus ditolak", !(await lib.saveMinutes(SLUG, acc(), null, { ...input, leaderOfficerId: crypto.randomUUID() })).success);
  cek("pengurus periode draf ditolak", !(await lib.saveMinutes(SLUG, acc(), null, { ...input, leaderOfficerId: draf.id })).success);
  const jahat = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] });
  const bersih = await lib.saveMinutes(SLUG, acc(), null, { ...input, story: jahat });
  if (bersih.success) minutesIds.push(bersih.id);
  cek("tautan berbahaya di editor dibuang", bersih.success && !(await lib.getMinutes(SLUG, acc(), bersih.id))?.story?.includes("javascript:"));
  const gambar = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "ada" }] }, { type: "image", attrs: { src: "https://luar.test/x.png" } }] });
  const tanpaGambar = await lib.saveMinutes(SLUG, acc(), null, { ...input, story: gambar });
  if (tanpaGambar.success) minutesIds.push(tanpaGambar.id);
  cek("gambar dari luar dibuang", tanpaGambar.success && !(await lib.getMinutes(SLUG, acc(), tanpaGambar.id))?.story?.includes("luar.test"));
  const sign = await import("@/lib/minutes-sign.server");
  const ttdId = tanpaGambar.success ? tanpaGambar.id : "";
  const link = await sign.signLink(SLUG, acc(), ttdId, "notulis");
  const token = link.success ? link.path.split("/").pop()! : "";
  cek("tautan tanda tangan notulis", !!token);
  const baris = await lib.getMinutes(SLUG, acc(), ttdId);
  const akun = await sign.signerUserId(SLUG, baris!, "notulis");
  const versi = baris!.updatedAt.toISOString();
  cek("orang lain ditolak", !(await sign.signMinutes(SLUG, token, "orang-lain", versi)).success);
  cek("versi lama ditolak", !(await sign.signMinutes(SLUG, token, akun!, "2000-01-01T00:00:00.000Z")).success);
  cek("notulis menandatangani", (await sign.signMinutes(SLUG, token, akun!, versi)).success);
  cek("tidak bisa dua kali", !(await sign.signMinutes(SLUG, token, akun!, versi)).success);
  cek("isi terkunci setelah ditandatangani", !(await lib.saveMinutes(SLUG, acc(), ttdId, input)).success);
  cek("QR tersedia", !!(await sign.signedQr(SLUG, ttdId)).notulis?.qrDataUrl);
  cek("belum bisa dibagikan (baru satu tanda tangan)", !(await sign.shareLink(SLUG, acc(), ttdId)).success);
  // Tanda tangan pimpinan diisi langsung: tenant uji belum tentu punya pimpinan berakun
  if ((await sign.signLink(SLUG, acc(), ttdId, "leader")).success) {
    const { createTenantDb } = await import("@jalajogja/db");
    const { eq } = await import("drizzle-orm");
    const { db: tdb, schema } = createTenantDb(SLUG);
    await tdb.update(schema.minutesSignatures).set({ signedAt: new Date() }).where(eq(schema.minutesSignatures.minutesId, ttdId));
    const bagi = await sign.shareLink(SLUG, acc(), ttdId);
    const kunci = bagi.success ? bagi.path.split("/").pop()! : "";
    cek("tautan bagikan setelah dua tanda tangan", !!(await sign.sharedMinutes(SLUG, kunci)));
    await sign.cancelSignatures(SLUG, acc(), ttdId);
    cek("tautan bagikan mati setelah dibatalkan", !(await sign.sharedMinutes(SLUG, kunci)));
  } else cek("tautan tanda tangan pimpinan", false);
  cek("batalkan lalu bisa diubah", (await sign.cancelSignatures(SLUG, acc(), ttdId)).success && (await lib.saveMinutes(SLUG, acc(), ttdId, input)).success);
  cek("tautan lama mati", !(await sign.signContext(SLUG, token)));
  cek("tanpa hak tulis ditolak", !(await lib.saveMinutes(SLUG, acc({ canWrite: false }), null, input)).success);

  const res = await lib.saveMinutes(SLUG, acc(), null, input);
  cek("tersimpan", res.success);
  if (res.success) {
    minutesIds.push(res.id);
    const row = await lib.getMinutes(SLUG, acc(), res.id);
    cek("nama peserta dari database", row?.attendees[0]?.name === "TES-NOTULEN Peserta");
    cek("nama pimpinan dari database", row?.leaderName === "TES-NOTULEN Ketua");
    const rapat = () => tdb.select().from(schema.activities).where(eq(schema.activities.minutesId, res.id));
    const [a] = await rapat();
    cek("rapat masuk laporan", a?.kind === "rapat" && a.detail.meetingType === "Rapat Pengurus" && a.participants === 1);
    cek("keputusan masuk laporan", !!a?.result?.startsWith('{"type":"doc"') && a.result.includes("Setuju") && a.result.includes("Lanjut"));
    cek("ubah tersimpan", (await lib.saveMinutes(SLUG, acc(), res.id, { ...input, title: "TES-NOTULEN Ubah" })).success);
    const sesudah = await rapat();
    cek("laporan ikut berubah, tidak dobel", sesudah.length === 1 && sesudah[0]!.title === "TES-NOTULEN Ubah");
    const lain = acc({ ownOnly: true, tenantUser: { ...acc().tenantUser, id: crypto.randomUUID() } });
    cek("level Sendiri tidak melihat milik orang lain", !(await lib.getMinutes(SLUG, lain, res.id)));
    cek("level Sendiri tidak bisa mengubah milik orang lain", !(await lib.saveMinutes(SLUG, lain, res.id, input)).success);
    cek("tanpa hak hapus ditolak", !(await lib.deleteMinutes(SLUG, acc({ canDelete: false }), res.id)).success);
    cek("hapus", (await lib.deleteMinutes(SLUG, acc(), res.id)).success);
    cek("rapat di laporan ikut terhapus", (await rapat()).length === 0);
  }
  cek("bendahara punya akses penuh", getPermission({ role: "bendahara" }, "notulensi") === "full");
} finally {
  if (minutesIds.length) await tdb.delete(schema.meetingMinutes).where(inArray(schema.meetingMinutes.id, minutesIds));
  await tdb.delete(schema.meetingMinutes).where(eq(schema.meetingMinutes.title, "TES-NOTULEN Rapat"));
  if (officerIds.length) await tdb.delete(schema.officers).where(inArray(schema.officers.id, officerIds));
  if (termIds.length) await tdb.delete(schema.officerTerms).where(inArray(schema.officerTerms.id, termIds));
  if (memberIds.length) {
    await db.delete(tenantMemberships).where(inArray(tenantMemberships.memberId, memberIds));
    await db.delete(members).where(inArray(members.id, memberIds));
  }
}
console.log(gagal ? `${gagal} GAGAL` : "Semua lulus");
process.exit(gagal ? 1 : 0);
