// HANYA DB lokal. bun run --preload ./scripts/stub-server-only.ts scripts/smoke-sinergi.ts
import { eq, inArray } from "drizzle-orm";
import { db, members, tenants, tenantMemberships, contacts, memberBusinesses, memberNeeds, addresses } from "@jalajogja/db";
import { getSinergi, getTenantNeeds, getViewableMemberIds, isSinergiMember } from "../lib/sinergi.server";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
let failed = 0;
const check = (label: string, ok: boolean) => { console.log(ok ? "OK   " : "GAGAL", label); if (!ok) failed++; };
const all = { usaha: true, profesional: true, pesantren: true };

const [tenant] = await db.select({ id: tenants.id }).from(tenants).limit(1);
const [hidden] = await db.insert(contacts).values({ whatsapp: "+620000000001", email: "tes@contoh.invalid" }).returning({ id: contacts.id });
const ids: string[] = [];
async function member(name: string, withMembership = true) {
  const [m] = await db.insert(members).values({ name, graduationYear: 2001 }).returning({ id: members.id });
  if (withMembership) await db.insert(tenantMemberships).values({ tenantId: tenant.id, memberId: m.id, status: "active" });
  ids.push(m.id);
  return m.id;
}
try {
  const penjual = await member("TES Penjual");
  const pembeli = await member("TES Pembeli");
  const luar = await member("TES Luar", false);
  await db.insert(memberBusinesses).values({ memberId: penjual, name: "TES Konveksi", businessFields: ["Tekstil, Konveksi & Fashion"], contactId: hidden.id });
  await db.insert(memberBusinesses).values([
    { memberId: pembeli, name: "TES Warung", neededTags: ["Tekstil, Konveksi & Fashion"] },
    { memberId: luar, name: "TES Toko Luar", neededTags: ["Tekstil, Konveksi & Fashion"] },
  ]);
  // Sumber lama tidak boleh dibaca lagi
  await db.insert(memberNeeds).values({ memberId: penjual, neededTags: ["TES Kebutuhan Lama"] });

  const seller = await getSinergi(penjual, all, "all");
  check("pembeli muncul bagi penjual", seller.wantMine.some((c) => c.ownerName === "TES Pembeli"));
  check("yang tanpa keanggotaan tidak muncul", !seller.wantMine.some((c) => c.ownerName === "TES Luar"));
  const buyer = await getSinergi(pembeli, all, "angkatan");
  const card = buyer.haveMine.find((c) => c.title === "TES Konveksi");
  check("penyedia muncul dari bidang usaha + saringan angkatan", !!card && card.fromFieldOnly);
  check("kontak tertutup tidak ikut", !!card && !card.whatsapp && !card.email && !card.phone);
  check("kebutuhan lepas (member_needs) tidak dipakai", !seller.allNeeds.includes("TES Kebutuhan Lama"));
  const board = await getTenantNeeds(tenant.id, penjual, all);
  check("papan: kebutuhan menempel pada nama usaha", board.some((c) => c.title === "TES Warung" && c.ownerName === "TES Pembeli"));
  check("papan: bukan anggota tidak tampil", !board.some((c) => c.title === "TES Toko Luar"));
  check("data sinergi saya per entri", seller.myEntries.some((e) => e.title === "TES Konveksi"));
  check("kecocokan menyebut nama usaha saya", seller.wantMine.some((c) => c.ownerName === "TES Pembeli" && !!c.mineNames?.includes("TES Konveksi")));
  check("penyedia cocok untuk usaha saya", (await getSinergi(pembeli, all, "all")).haveMine.some((c) => c.title === "TES Konveksi" && !!c.mineNames?.includes("TES Warung")));
  const tanpaAlamat = (await getSinergi(pembeli, all, "all")).circle;
  check("circle: bawaan semua data", tanpaAlamat.area === "semua" && tanpaAlamat.areas.length === 1 && tanpaAlamat.cards.some((c) => c.title === "TES Konveksi"));
  const sama = (await getSinergi(pembeli, all, "all", { group: "marhalah" })).circle;
  check("circle: satu marhalah", sama.cards.some((c) => c.title === "TES Konveksi") && sama.groups.includes("marhalah"));
  const lihat = await getViewableMemberIds(tenant.id);
  check("tombol detail hanya untuk anggota organisasi ini", lihat.has(penjual) && !lihat.has(luar));
  const toko = (await getSinergi(penjual, all, "all")).myEntries.find((e) => e.title === "TES Konveksi")!;
  await db.insert(memberBusinesses).values({ memberId: penjual, name: "TES Cabang Lain", offeredTags: ["TES Barang Lain"] } as never);
  const satu = await getSinergi(penjual, all, "all", {}, `usaha-${toko.id}`);
  check("filter usaha: hanya tawaran usaha itu", !satu.allOffers.includes("TES Barang Lain") && satu.myEntries.length === 2);
  check("filter dengan kunci asing diabaikan", (await getSinergi(penjual, all, "all", {}, "usaha-bukan-milik")).allOffers.includes("TES Barang Lain"));
  await db.insert(memberBusinesses).values({ memberId: pembeli, name: "TES Sektor Saya", sector: "TES-S", businessFields: ["TES-B"] } as never);
  await db.insert(memberBusinesses).values([
    { memberId: penjual, name: "TES Sesektor", sector: "TES-S" },
    { memberId: penjual, name: "TES Sebidang", businessFields: ["TES-B"] },
  ] as never);
  const [wil] = await db.insert(addresses).values({ provinceId: 34 }).returning({ id: addresses.id });
  await db.update(members).set({ homeAddressId: wil!.id }).where(inArray(members.id, [pembeli, penjual]));
  const sektor = (await getSinergi(pembeli, all, "all", { area: "provinsi", group: "sektor" })).circle;
  const prov = (await getSinergi(pembeli, all, "all", { area: "provinsi" })).circle;
  check("circle: provinsi menyaring yang tanpa alamat daerah", prov.cards.every((c) => c.ownerName !== "TES Toko Luar") && prov.cards.length < (await getSinergi(pembeli, all, "all")).circle.cards.length + 1);
  check("circle: satu sektor dalam provinsi", sektor.area === "provinsi" && sektor.cards.some((c) => c.title === "TES Sesektor") && !sektor.cards.some((c) => c.title === "TES Sebidang"));
  const bidang = (await getSinergi(pembeli, all, "all", { group: "bidang" })).circle;
  check("circle: satu bidang", bidang.cards.some((c) => c.title === "TES Sebidang") && !bidang.cards.some((c) => c.title === "TES Sesektor"));
  const warung = sektor.refs.find((e) => e.title === "TES Warung")!;
  check("circle: acuan usaha tanpa sektor → tombol sektor tidak berlaku", (await getSinergi(pembeli, all, "all", { group: "sektor", ref: `usaha-${warung.id}` })).circle.group === null);
  await db.update(members).set({ homeAddressId: null }).where(inArray(members.id, [pembeli, penjual]));
  await db.delete(addresses).where(eq(addresses.id, wil!.id));
  await db.update(members).set({ graduationYear: 1999, graduationPeriod: "akhir" }).where(inArray(members.id, [pembeli, penjual]));
  const akhir = async () => (await getSinergi(pembeli, all, "angkatan")).haveMine.some((c) => c.title === "TES Konveksi");
  check("1999 Akhir bertemu 1999 Akhir", await akhir());
  await db.update(members).set({ graduationPeriod: null }).where(eq(members.id, penjual));
  check("1999 tanpa periode tidak ikut 1999 Akhir", !(await akhir()));
  await db.update(members).set({ graduationYear: 2001, graduationPeriod: null }).where(inArray(members.id, [pembeli, penjual]));
  check("diri sendiri tidak muncul", !seller.haveMine.some((c) => c.ownerName === "TES Penjual"));
  const off = await getSinergi(pembeli, { ...all, usaha: false }, "all");
  check("modul dimatikan tidak tampil", !off.haveMine.some((c) => c.title === "TES Konveksi"));
  check("syarat anggota", (await isSinergiMember(penjual)) && !(await isSinergiMember(luar)));
  await db.insert(memberBusinesses).values([
    { memberId: pembeli, name: "TES Toko", category: "Trading", legality: "Belum Memiliki Legalitas", businessFields: ["Tekstil, Konveksi & Fashion"] },
    { memberId: penjual, name: "TES Pabrik", category: "Produsen", businessFields: ["Tekstil"] },
    { memberId: penjual, name: "TES Kantor Notaris", businessFields: ["Notaris"] },
  ]);
  const rec = await getSinergi(pembeli, all, "all");
  const keys = rec.suggestions.map((s) => s.key);
  check("saran notaris + produsen (sinonim bidang)", keys.includes("legalitas") && keys.includes("produsen"));
  check("saran tanpa penyedia tidak tampil", !keys.includes("website"));
  await db.insert(memberNeeds).values({ memberId: pembeli, hiddenRules: ["legalitas"] });
  const after = await getSinergi(pembeli, all, "all");
  check("saran bisa disembunyikan", !after.suggestions.some((s) => s.key === "legalitas") && after.hiddenCount === 1);
} finally {
  await db.delete(members).where(inArray(members.id, ids));   // usaha & kebutuhan ikut terhapus (cascade)
  await db.delete(contacts).where(eq(contacts.id, hidden.id));
}
console.log(failed ? `${failed} GAGAL` : "SEMUA LULUS");
process.exit(failed ? 1 : 0);
