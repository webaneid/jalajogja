// @ts-nocheck — alat dev (bun). Uji simpan per entri data anggota. HANYA DB lokal.
//   cd apps/web && bun run --preload ./scripts/stub-server-only.ts scripts/smoke-member-data.ts
import { eq, inArray } from "drizzle-orm";
import { db, members, contacts, addresses, socialMedias, memberBusinesses, memberOwnedPesantren, memberProfessionals, memberEducations } from "@jalajogja/db";
import { saveBusinesses, savePesantren, saveProfessionals, saveEducations } from "../lib/member-data/collections.server";
import { getPesantrenRows, getProfessionalRows } from "../lib/member-data/queries.server";

if (!/@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya DB lokal.");

let fails = 0;
const ok = (n, v) => { console.log((v ? "PASS " : "FAIL ") + n); if (!v) fails++; };
const [a, b] = await db.insert(members).values([{ name: "smoke-data-a" }, { name: "smoke-data-b" }]).returning();
const rows = (t, m = a) => db.select().from(t).where(eq(t.memberId, m.id));
const one = (t, id) => db.select().from(t).where(eq(t.id, id)).then((r) => r[0]);
const biz = { name: "Toko A", category: "Jasa", sector: "Kuliner", phone: "081234567890", isPhonePublic: true, addressDetail: "Jl. Satu", instagram: "satu" };

try {
  // Query baca bersama (halaman admin + /akun): hanya milik anggota yang diminta
  await savePesantren(b.id, [{ name: "Pondok B", phone: "081234567890" }]);
  const pes = await getPesantrenRows(b.id);
  ok("baca pesantren + kontak", pes.length === 1 && pes[0].pesPhone === "+6281234567890");
  ok("baca pesantren anggota lain kosong", (await getPesantrenRows(a.id)).length === 0 && (await getProfessionalRows(a.id)).length === 0);
  await savePesantren(b.id, []);
  const [id1] = await saveBusinesses(a.id, [biz]);
  const first = await one(memberBusinesses, id1);
  ok("entri baru tersimpan", !!first.contactId && !!first.addressId && !!first.socialMediaId);

  const { isPhonePublic: _, ...noFlag } = biz;
  const ids = await saveBusinesses(a.id, [{ ...noFlag, id: id1, name: "Toko A2" }, { ...biz, name: "Toko B" }]);
  const after = await one(memberBusinesses, id1);
  ok("id entri tetap", ids[0] === id1 && after.name === "Toko A2");
  ok("kontak/alamat/sosmed diubah di tempat", after.contactId === first.contactId && after.addressId === first.addressId && after.socialMediaId === first.socialMediaId);
  const c = await one(contacts, after.contactId);
  ok("flag publik bertahan bila tidak dikirim", c.isPhonePublic === true && c.phone === "+6281234567890");

  await saveBusinesses(a.id, [{ id: id1, name: "Toko A3", category: "Jasa", sector: "Kuliner" }, { ...biz, id: ids[1], name: "Toko B" }]);
  ok("mengosongkan kontak/alamat/sosmed tersimpan", (await one(contacts, c.id)).phone === null && (await one(addresses, first.addressId)).detail === null && (await one(socialMedias, first.socialMediaId)).instagram === null);

  await saveBusinesses(a.id, [{ id: id1, name: "" }, { ...biz, id: ids[1], name: "Toko B" }]);
  ok("entri lama tidak lengkap dibiarkan", (await one(memberBusinesses, id1))?.name === "Toko A3");

  const [other] = await saveBusinesses(b.id, [biz]);
  const res = await saveBusinesses(a.id, [{ ...biz, id: other, name: "BAJAK" }]);
  ok("id milik anggota lain tidak tersentuh", res[0] !== other && (await one(memberBusinesses, other)).name === "Toko A");
  ok("entri yang tidak dikirim dihapus", (await rows(memberBusinesses)).length === 1);

  const beforeFail = await rows(memberBusinesses);
  await saveBusinesses(a.id, [{ ...biz, id: beforeFail[0].id, name: "Ubah" }, { ...biz, name: "x\u0000" } /* byte nol ditolak Postgres */]).then(
    () => ok("kegagalan dilempar", false), () => ok("kegagalan dilempar", true));
  const afterFail = await rows(memberBusinesses);
  ok("gagal di tengah → tidak ada yang berubah", afterFail.length === beforeFail.length && afterFail[0].name === beforeFail[0].name);

  const [p] = await savePesantren(a.id, [{ name: "PM Uji", hpPimpinan: "081200000000" }]);
  ok("pesantren: id tetap", (await savePesantren(a.id, [{ id: p, name: "PM Uji 2" }]))[0] === p && (await rows(memberOwnedPesantren)).length === 1);
  const prof = { professionCategory: "Kesehatan", professionType: "Dokter", description: "x", startYear: 2000, phone: "081200000001" };
  const [f] = await saveProfessionals(a.id, [prof]);
  ok("profesional: id tetap", (await saveProfessionals(a.id, [{ ...prof, id: f }]))[0] === f && (await rows(memberProfessionals)).length === 1);
  const [e] = await saveEducations(a.id, [{ level: "S1", institutionName: "Unida", isGontor: false }]);
  ok("pendidikan: id tetap", (await saveEducations(a.id, [{ id: e, level: "S2", institutionName: "Unida", isGontor: false }]))[0] === e && (await rows(memberEducations)).length === 1);
  await saveEducations(a.id, []);
  ok("daftar kosong menghapus semua", (await rows(memberEducations)).length === 0);
} finally {
  for (const m of [a, b]) {
    for (const t of [memberBusinesses, memberOwnedPesantren, memberProfessionals]) {
      const r = await rows(t, m);
      await db.delete(t).where(eq(t.memberId, m.id));
      for (const [col, tbl] of [["contactId", contacts], ["addressId", addresses], ["socialMediaId", socialMedias]]) {
        const x = r.map((y) => y[col]).filter(Boolean);
        if (x.length) await db.delete(tbl).where(inArray(tbl.id, x));
      }
    }
  }
  await db.delete(members).where(inArray(members.id, [a.id, b.id]));
}
console.log(fails ? `${fails} GAGAL` : "SEMUA LULUS");
process.exit(fails ? 1 : 0);
