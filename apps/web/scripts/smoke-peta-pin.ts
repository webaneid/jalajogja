// Uji pin lokasi usaha/pesantren (DB LOKAL).
// Jalankan: bun run --preload ./scripts/stub-server-only.ts scripts/smoke-peta-pin.ts
import { eq, like } from "drizzle-orm";
import { db, members, memberBusinesses, memberOwnedPesantren, addresses } from "@jalajogja/db";

const dbUrl = new URL(process.env.DATABASE_URL ?? "postgres://kosong/kosong");
if (!["localhost", "127.0.0.1"].includes(dbUrl.hostname) || dbUrl.pathname === "/jalakarta") throw new Error("Hanya untuk DB lokal");

const { saveBusinesses, savePesantren } = await import("@/lib/member-data/collections.server");
const { stripPublicFlags } = await import("@/lib/member-change.server");
const { publicPin } = await import("@/lib/map-pin");

let gagal = 0;
const cek = (nama: string, ok: boolean) => { console.log(`${ok ? "OK " : "GAGAL"} ${nama}`); if (!ok) gagal++; };

const [m] = await db.insert(members).values({ name: "TES-PIN satu" }).returning({ id: members.id });
const memberId = m!.id;
const usaha = { name: "Toko Uji", category: "Jasa", sector: "Teknologi & Informasi" };
const baca = async () => (await db
  .select({ showMap: memberBusinesses.showMap, lat: addresses.latitude, lng: addresses.longitude, addressId: addresses.id, id: memberBusinesses.id })
  .from(memberBusinesses).leftJoin(addresses, eq(addresses.id, memberBusinesses.addressId))
  .where(eq(memberBusinesses.memberId, memberId)))[0]!;
const bersih: string[] = [];
try {
  const [id] = await saveBusinesses(memberId, [{ ...usaha, latitude: -7.7956123456, longitude: 110.3695, showMap: true }]);
  let r = await baca(); bersih.push(r.addressId!);
  cek("pin tersimpan (6 desimal) walau alamat kosong", r.lat === -7.795612 && r.lng === 110.3695 && r.showMap);

  await saveBusinesses(memberId, [{ ...usaha, id: id! }]);
  r = await baca(); cek("simpan tanpa koordinat tidak menghapus pin/saklar", r.lat === -7.795612 && r.showMap);

  await saveBusinesses(memberId, [{ ...usaha, id: id!, latitude: 999, longitude: 1 }]);
  r = await baca(); cek("koordinat di luar rentang diabaikan", r.lat === -7.795612);
  await saveBusinesses(memberId, [{ ...usaha, id: id!, latitude: "1" as never, longitude: 1 }]);
  r = await baca(); cek("koordinat bukan angka diabaikan", r.lat === -7.795612);

  await saveBusinesses(memberId, stripPublicFlags([{ ...usaha, id: id!, showMap: false, latitude: -6.2, longitude: 106.8 }]));
  r = await baca(); cek("admin (akun anggota): pin berubah, peta disembunyikan", r.lat === -6.2 && !r.showMap);
  await saveBusinesses(memberId, [{ ...usaha, id: id!, showMap: true }]);

  await saveBusinesses(memberId, stripPublicFlags([{ ...usaha, id: id!, latitude: -6.2, longitude: 106.8 }]));
  r = await baca(); cek("admin menyimpan tanpa memindahkan: peta tetap tampil", r.showMap);
  await saveBusinesses(memberId, stripPublicFlags([{ ...usaha, id: id!, latitude: -6.3, longitude: 106.8 }]));
  r = await baca(); cek("admin memindahkan pin: peta disembunyikan", r.lat === -6.3 && !r.showMap);
  await saveBusinesses(memberId, [{ ...usaha, id: id!, latitude: -6.4, longitude: 106.8, showMap: true }]);
  r = await baca(); cek("pemilik memindahkan + menyalakan: tampil", r.lat === -6.4 && r.showMap);

  await saveBusinesses(memberId, [{ ...usaha, id: id!, latitude: null, longitude: null, showMap: true }]);
  r = await baca(); cek("hapus pin mematikan saklar", r.lat === null && !r.showMap);

  await savePesantren(memberId, [{ name: "Pondok Uji", latitude: -7.1, longitude: 112.4, showMap: true }]);
  const [p] = await db.select({ showMap: memberOwnedPesantren.showMap, lat: addresses.latitude, addressId: addresses.id })
    .from(memberOwnedPesantren).leftJoin(addresses, eq(addresses.id, memberOwnedPesantren.addressId))
    .where(eq(memberOwnedPesantren.memberId, memberId));
  bersih.push(p!.addressId!);
  cek("pesantren: pin + saklar tersimpan", p!.lat === -7.1 && p!.showMap);

  cek("publik: saklar mati → tidak ada koordinat", publicPin(false, -7.1, 112.4) === null);
  cek("publik: tanpa pin → null", publicPin(true, null, null) === null);
  cek("publik: menyala + pin → koordinat", publicPin(true, -7.1, 112.4)?.lat === -7.1);
} finally {
  await db.delete(members).where(like(members.name, "TES-PIN %"));
  for (const a of bersih.filter(Boolean)) await db.delete(addresses).where(eq(addresses.id, a));
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
