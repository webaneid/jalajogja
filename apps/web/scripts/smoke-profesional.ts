// Regresi aturan Profesional dan batas tampil publik. HANYA database lokal.
// bun run --preload ./scripts/stub-server-only.ts scripts/smoke-profesional.ts
import { db, members, memberProfessionals, memberBusinesses, contacts, addresses, tenants, tenantMemberships } from "@jalajogja/db";
import { eq, and, inArray } from "drizzle-orm";
import { saveProfessionals, saveBusinesses, CollectionInputError } from "@/lib/member-data/collections.server";
import { getSinergi } from "@/lib/sinergi.server";
import { publicProfessional } from "@/lib/professional-visibility.server";
import { isProfessionalComplete, professionalError } from "@/lib/professional-rules";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) throw new Error("Hanya untuk DB lokal.");
let gagal = 0;
const cek = (nama: string, ok: boolean) => { if (!ok) gagal++; console.log(`${ok ? "LULUS" : "GAGAL"}  ${nama}`); };

const base = { employmentType: "ASN/PPPK", professionCategory: "Pendidikan & Akademik", professionType: "Guru",
  institution: "MAN 1 Uji", addressProvinceId: 11, addressRegencyId: 1101 };
const jasa = { ...base, offersService: true, offeredTags: ["Les Bahasa Arab"], neededTags: ["Web Design"],
  description: "Uji", startYear: 2015, addressDistrictId: 110101, whatsapp: "+628120000999" };

cek("belum jawab jasa ditolak", !!professionalError(base));
cek("tanpa jasa cukup data kerja", professionalError({ ...base, offersService: false }) === null);
cek("jasa tanpa 'disediakan' ditolak", !!professionalError({ ...jasa, offeredTags: [] }));
cek("jasa tanpa 'dibutuhkan' ditolak", !!professionalError({ ...jasa, neededTags: [] }));
cek("jasa lengkap diterima", professionalError(jasa) === null);
cek("instansi wajib, kecuali TNI/Polri", !!professionalError({ ...base, offersService: false, institution: "" })
  && professionalError({ ...base, offersService: false, institution: "", employmentType: "TNI/Polri" }) === null);
cek("status di luar daftar ditolak", !!professionalError({ ...base, offersService: false, employmentType: "Raja" }));
cek("data lama tetap dinilai aturan lama", isProfessionalComplete({ offersService: null, professionCategory: "Kesehatan",
  professionType: "Dokter", description: "x", startYear: 2000, addressDistrictId: 1, whatsapp: "+62" }));

const [w] = (await db.execute(
  (await import("drizzle-orm")).sql`select r.province_id p, r.id r, d.id d from public.ref_districts d join public.ref_regencies r on r.id=d.regency_id limit 1`)) as any;
const loc = { addressProvinceId: w.p, addressRegencyId: w.r, addressDistrictId: w.d };
const [m] = await db.insert(members).values({ name: "Uji Profesional" }).returning({ id: members.id });
const [tenant] = await db.select({ id: tenants.id }).from(tenants).limit(1);
const [lain] = await db.insert(members).values({ name: "Uji Lain" }).returning({ id: members.id });
try {
  await db.insert(tenantMemberships).values([m!.id, lain!.id].map((memberId) => ({ tenantId: tenant!.id, memberId, status: "active" as const })));
  const tolak = async (id: string, e: any) => saveProfessionals(id, [e]).then(() => false, (x) => x instanceof CollectionInputError);
  cek("server menolak isian kurang", await tolak(m.id, { ...base, ...loc }));

  const [idData] = await saveProfessionals(m.id, [{ ...base, ...loc, offersService: false, offeredTags: ["Selundupan"], neededTags: ["Les Bahasa Arab"], position: "Wali Kelas" }]);
  const [idJasa] = await saveProfessionals(lain.id, [{ ...jasa, ...loc, neededTags: ["Guru"] }]);
  const [row] = await db.select().from(memberProfessionals).where(eq(memberProfessionals.id, idData!));
  cek("tanpa jasa: tersimpan, 'disediakan' dikosongkan", !!row && row.offeredTags.length === 0 && row.position === "Wali Kelas");

  const tampil = (await db.select({ id: memberProfessionals.id }).from(memberProfessionals)
    .where(and(publicProfessional(), inArray(memberProfessionals.id, [idData!, idJasa!])))).map((r) => r.id);
  cek("publik hanya melihat yang membuka jasa", tampil.length === 1 && tampil[0] === idJasa);

  cek("id milik orang lain tidak dianggap data lama", await tolak(m.id, { ...base, ...loc, id: idJasa! }));

  const semua = await getSinergi(lain.id, { usaha: true, pesantren: true, profesional: true }, "all");
  cek("sinergi orang lain tidak memuat yang tanpa jasa", ![...semua.haveMine, ...semua.wantMine].some((c) => c.key === `profesional-${idData}`));
  cek("isian aneh ditolak", await tolak(m.id, { ...base, ...loc, offersService: "true" })
    && await tolak(m.id, null) && await tolak(m.id, { ...base, ...loc, offersService: false, startYear: 1e12 }));

  await db.update(memberProfessionals).set({ offersService: null }).where(eq(memberProfessionals.id, idData!));
  await saveProfessionals(m.id, [{ id: idData!, ...base, ...loc }]);
  const [lama] = await db.select().from(memberProfessionals).where(eq(memberProfessionals.id, idData!));
  cek("data lama bisa ikut tersimpan tanpa dijawab, tetap NULL", !!lama && lama.offersService === null);
  cek("id lama tidak bisa dipakai dua entri", await saveProfessionals(m.id, [{ id: idData!, ...base, ...loc }, { id: idData!, ...base, ...loc }])
    .then(() => false, (x) => x instanceof CollectionInputError));

  // Usaha: tawaran wajib, tapi data lama yang kosong tidak diblokir
  const usaha = { name: "Usaha Uji", category: "Jasa", sector: "Jasa" };
  const tolakUsaha = (list: any[]) => saveBusinesses(m.id, list).then(() => false, (x) => x instanceof CollectionInputError);
  cek("usaha baru tanpa tawaran ditolak", await tolakUsaha([usaha]));
  const [lamaUsaha] = await db.insert(memberBusinesses).values({ memberId: m!.id, name: "Usaha Lama", category: "Jasa", sector: "Jasa" } as never).returning({ id: memberBusinesses.id });
  cek("usaha lama tanpa tawaran tetap tersimpan", !(await tolakUsaha([{ ...usaha, id: lamaUsaha!.id }])));
  cek("id usaha lama tidak bisa dipakai dua entri", await tolakUsaha([{ ...usaha, id: lamaUsaha!.id }, { ...usaha, id: lamaUsaha!.id }]));
} finally {
  const rows = await db.select().from(memberProfessionals).where(inArray(memberProfessionals.memberId, [m.id, lain.id]));
  await db.delete(members).where(inArray(members.id, [m.id, lain.id]));
  for (const r of rows) {
    if (r.contactId) await db.delete(contacts).where(eq(contacts.id, r.contactId));
    if (r.addressId) await db.delete(addresses).where(eq(addresses.id, r.addressId));
  }
}
console.log(gagal ? `${gagal} GAGAL` : "SEMUA LULUS");
process.exit(gagal ? 1 : 0);
