/**
 * Organisasi contoh untuk screenshot dokumentasi. DB LOKAL saja, seluruh isinya rekaan.
 *   bun run --preload ./scripts/stub-server-only.ts scripts/dokumentasi/organisasi-contoh.ts          → buat ulang dari nol
 *   ... organisasi-contoh.ts --hapus                                                                  → hapus bersih
 */
import { DeleteBucketCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { hashPassword } from "better-auth/crypto";
import {
  addresses, contacts, createTenantDb, createTenantSchemaInDb, db, forumMembershipSequences, generateMemberNumber,
  memberBusinesses, members, tenantMemberships, tenants, upsertSetting,
} from "@jalajogja/db";
import { isiKonten } from "./konten-contoh";
import { ensureBucket, privateBucket, publicUrl, s3, tenantBucket, uploadFile } from "@/lib/minio";

const host = new URL(process.env.DATABASE_URL ?? "postgres://tidak-ada").hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) throw new Error("Hanya untuk database lokal.");

export const SLUG = "forum-contoh";
const DOMAIN_EMAIL = "contoh.test";

/** Peran yang dipakai untuk login saat mengambil gambar. */
export const PENGURUS = {
  owner: "Abdullah Hakim", ketua: "Hasan Mubarok", sekretaris: "Siti Rahmawati", bendahara: "Fauzan Azhari", divisi: "Nur Aisyah",
} as const;
export type Peran = keyof typeof PENGURUS;
export const emailPengurus = (peran: Peran) => `${peran}@${DOMAIN_EMAIL}`;
const PEREMPUAN = ["Siti Rahmawati", "Nur Aisyah"];

const ANGGOTA: [nama: string, gender: "male" | "female", lahir: string, lulus: number][] = [
  ["Ahmad Zulkifli", "male", "1985-03-12", 2004],
  ["Dewi Lestari", "female", "1993-01-17", 2012],
  ["Yusuf Ramadhan", "male", "1988-09-30", 2007],
  ["Maryam Salsabila", "female", "1995-05-08", 2014],
  ["Bilal Setiawan", "male", "1991-06-21", 2010],
  ["Khadijah Amalia", "female", "1989-12-02", 2008],
  ["Umar Hidayat", "male", "1980-02-14", 1999],
];
/** Anggota biasa yang sudah punya akun login (di luar pengurus). */
export const ANGGOTA_BERAKUN = ["Khadijah Amalia", "Umar Hidayat", "Yusuf Ramadhan", "Ahmad Zulkifli"] as const;
export type AnggotaBerakun = (typeof ANGGOTA_BERAKUN)[number];
export const emailNama = (nama: string) => `${nama.toLowerCase().replace(/\W+/g, ".")}@${DOMAIN_EMAIL}`;
/** Mendaftar sendiri lewat website, menunggu persetujuan. */
const PENDAFTAR: typeof ANGGOTA = [
  ["Ilham Pratama", "male", "1996-10-11", 2015],
  ["Laila Nurhayati", "female", "1997-04-19", 2016],
];

/** Nama orang, usaha, dan pesantren di luar organisasi contoh: tidak boleh terlihat di gambar. */
export async function namaSungguhan(): Promise<string[]> {
  const rows = await db.execute(sql`
    WITH luar AS (SELECT m.id, m.name FROM public.members m WHERE NOT EXISTS (
      SELECT 1 FROM public.tenant_memberships t JOIN public.tenants o ON o.id = t.tenant_id WHERE t.member_id = m.id AND o.slug = ${SLUG}))
    SELECT lower(trim(name)) AS n FROM luar
    UNION SELECT lower(trim(name)) FROM public.member_businesses WHERE member_id IN (SELECT id FROM luar)
    UNION SELECT lower(trim(name)) FROM public.member_owned_pesantren WHERE member_id IN (SELECT id FROM luar)`) as unknown as { n: string }[];
  return rows.map((r) => r.n).filter((n) => n.length > 5);
}

export async function hapusOrganisasi() {
  for (const Bucket of [tenantBucket(SLUG), privateBucket(SLUG)]) {
    for (;;) {
      const isi = await s3.send(new ListObjectsV2Command({ Bucket })).catch(() => null);
      if (!isi) break;
      for (const o of isi.Contents ?? []) await s3.send(new DeleteObjectCommand({ Bucket, Key: o.Key! }));
      if (!isi.IsTruncated) { await s3.send(new DeleteBucketCommand({ Bucket })); break; }
    }
  }
  const [tenant] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.slug, SLUG));
  if (tenant) {
    // Hanya anggota yang keanggotaannya di organisasi contoh saja
    const milik = await db.execute(sql`
      SELECT m.id, m.contact_id, m.home_address_id, m.social_media_id FROM public.members m
      WHERE (EXISTS (SELECT 1 FROM public.tenant_memberships t WHERE t.member_id = m.id AND t.tenant_id = ${tenant.id})
          OR EXISTS (SELECT 1 FROM public."user" u WHERE u.id = m.better_auth_user_id AND u.email LIKE ${`%@${DOMAIN_EMAIL}`}))
        AND NOT EXISTS (SELECT 1 FROM public.tenant_memberships t WHERE t.member_id = m.id AND t.tenant_id <> ${tenant.id})`) as unknown as
      { id: string; contact_id: string | null; home_address_id: string | null; social_media_id: string | null }[];
    const pemilik = milik.length ? milik.map((m) => m.id) : [tenant.id];
    for (const t of ["member_businesses", "member_professionals", "member_owned_pesantren"]) await db.execute(sql`
      WITH entri AS (DELETE FROM public.${sql.identifier(t)} WHERE member_id IN ${pemilik} RETURNING contact_id, address_id, social_media_id),
           kontak AS (DELETE FROM public.contacts WHERE id IN (SELECT contact_id FROM entri)),
           medsos AS (DELETE FROM public.social_medias WHERE id IN (SELECT social_media_id FROM entri))
      DELETE FROM public.addresses WHERE id IN (SELECT address_id FROM entri)`);
    for (const t of ["sinergi_programs", "forum_membership_sequences", "import_batches", "content_import_batches", "member_export_logs", "tenant_addon_installations"]) await db.execute(sql`DELETE FROM public.${sql.identifier(t)} WHERE tenant_id = ${tenant.id}`);
    await db.execute(sql.raw(`DROP SCHEMA IF EXISTS "tenant_${SLUG}" CASCADE`));
    await db.execute(sql`DELETE FROM public.tenant_memberships WHERE tenant_id = ${tenant.id}`);
    for (const m of milik) {
      await db.delete(members).where(eq(members.id, m.id));
      await db.execute(sql`DELETE FROM public.contacts WHERE id = ${m.contact_id}`);
      await db.execute(sql`DELETE FROM public.addresses WHERE id = ${m.home_address_id}`);
      await db.execute(sql`DELETE FROM public.social_medias WHERE id = ${m.social_media_id}`);
    }
    await db.delete(tenants).where(eq(tenants.id, tenant.id));
  }
  await db.execute(sql`DELETE FROM public.profiles WHERE email LIKE ${`%@${DOMAIN_EMAIL}`}`);
  await db.execute(sql`DELETE FROM public.otp_tokens WHERE phone LIKE '+6281200000%'`);
  await db.execute(sql`DELETE FROM public."user" WHERE email LIKE ${`%@${DOMAIN_EMAIL}`}`);
}

/** Hapus lalu buat dari nol. Password acak, berlaku sampai organisasi dibuat ulang. */
export async function buatOrganisasi() {
  await hapusOrganisasi();
  const password = crypto.randomUUID();
  const [tenant] = await db.insert(tenants).values({ slug: SLUG, name: "Forum Contoh Nusantara", tenantType: "forum" }).returning({ id: tenants.id });
  await createTenantSchemaInDb(db, SLUG);
  const { db: tdb, schema } = createTenantDb(SLUG);

  const tenantDb = createTenantDb(SLUG);
  const akunBaru = async (nama: string, email: string) => {
    const id = `contoh-${crypto.randomUUID()}`;
    await db.execute(sql`INSERT INTO public."user" (id, name, email, email_verified, created_at, updated_at) VALUES (${id}, ${nama}, ${email}, true, now(), now())`);
    await db.execute(sql`INSERT INTO public.account (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES (${id}, ${id}, 'credential', ${id}, ${await hashPassword(password)}, now(), now())`);
    return { id, email };
  };

  type Acuan = { id: number; province_id: number; kecamatan: number; cabang: string; profesi: number };
  const [acuan] = await db.execute(sql`
    SELECT r.id, r.province_id, (SELECT d.id FROM public.ref_districts d WHERE d.regency_id = r.id ORDER BY d.id LIMIT 1) AS kecamatan,
      (SELECT c.id FROM public.ref_ikpm_cabang c WHERE c.nama = 'Ponorogo') AS cabang,
      (SELECT p.id FROM public.ref_professions p WHERE p.name = 'Guru') AS profesi
    FROM public.ref_regencies r WHERE r.name = 'Kabupaten Ponorogo'`) as unknown as Acuan[];

  let urut = 0;
  const id: Record<string, string> = {};
  const anggota = async (nama: string, gender: "male" | "female", lahir: string, lulus: number, akun?: { id: string; email: string }, pendaftar = false) => {
    urut++;
    const nomor = `+6281200000${String(urut).padStart(3, "0")}`;
    const [kontak] = await db.insert(contacts).values({ phone: nomor, whatsapp: nomor, email: akun?.email ?? emailNama(nama) }).returning({ id: contacts.id });
    const [rumah] = await db.insert(addresses).values({
      label: "rumah", detail: `Jl. Contoh No. ${urut}`, provinceId: acuan!.province_id, regencyId: acuan!.id, districtId: acuan!.kecamatan,
    }).returning({ id: addresses.id });
    const [m] = await db.insert(members).values({
      birthRegencyId: acuan!.id, professionId: acuan!.profesi, primaryCabangRefId: acuan!.cabang, waliSantri: "bukan",
      domicileStatus: "permanent", homeAddressId: rumah!.id,
      name: nama, gender, birthDate: lahir, graduationYear: lulus, graduationPeriod: lulus === 1999 ? "awal" : undefined,
      stambukNumber: `99${String(urut).padStart(3, "0")}`,
      memberNumber: await generateMemberNumber(db, lahir), contactId: kontak!.id, betterAuthUserId: akun?.id,
    }).returning({ id: members.id });
    await db.insert(tenantMemberships).values({
      tenantId: tenant!.id, memberId: m!.id, status: "active", membershipType: "forum",
      ...(pendaftar
        ? { registeredVia: "self" as const, forumStatus: "pending" as const }
        : { registeredVia: "admin" as const, forumStatus: "active" as const, membershipNumber: `2026.${String(urut).padStart(5, "0")}`, joinedAt: "2026-01-10", approvedAt: new Date() }),
    });
    id[nama] = m!.id;
    return m!.id;
  };

  const penggunaId: Record<string, string> = {};
  for (const [peran, nama] of Object.entries(PENGURUS) as [Peran, string][]) {
    const akun = await akunBaru(nama, emailPengurus(peran));
    const memberId = await anggota(nama, PEREMPUAN.includes(nama) ? "female" : "male", "1984-04-15", 2003, akun);
    const [u] = await tdb.insert(schema.users).values({ betterAuthUserId: akun.id, memberId, role: peran }).returning({ id: schema.users.id });
    penggunaId[nama] = u!.id;
  }
  for (const a of ANGGOTA) await anggota(...a, (ANGGOTA_BERAKUN as readonly string[]).includes(a[0]) ? await akunBaru(a[0], emailNama(a[0])) : undefined);
  await db.insert(forumMembershipSequences).values({ tenantId: tenant!.id, lastNumber: urut });
  for (const a of PENDAFTAR) await anggota(...a, await akunBaru(a[0], emailNama(a[0])), true);
  await upsertSetting(tenantDb, "site_name", "general", "Forum Contoh Nusantara");
  await upsertSetting(tenantDb, "membership_config", "forum", {
    requiredProductId: null, productRequired: false, requiredCampaignId: null, campaignRequired: false,
    registrationInfo: null, membershipNumberFormat: "year_seq", requireApproval: true,
  });

  // Satu periode arsip dan satu periode aktif dengan tiga divisi
  const [, aktif] = await tdb.insert(schema.officerTerms).values([
    { name: "Periode 2023–2025", startDate: "2023-01-01", endDate: "2025-12-31", status: "closed" },
    { name: "Periode 2026–2028", startDate: "2026-01-01", endDate: "2028-12-31", status: "active" },
  ]).returning({ id: schema.officerTerms.id });
  const divisi = await tdb.insert(schema.divisions).values([
    { termId: aktif!.id, name: "Divisi Keanggotaan", code: "KGT", sortOrder: 1, permissions: { anggota: "edit", media: "edit" } },
    { termId: aktif!.id, name: "Divisi Usaha", code: "USH", sortOrder: 2, permissions: { toko: "edit", event: "edit" } },
    { termId: aktif!.id, name: "Divisi Media", code: "MED", sortOrder: 3, permissions: { website: "full", media: "full", pengumuman: "edit" } },
  ]).returning({ id: schema.divisions.id });
  const masa = { termId: aktif!.id, periodStart: "2026-01-01", periodEnd: "2028-12-31" };
  await tdb.insert(schema.officers).values([
    { ...masa, memberId: id["Abdullah Hakim"]!, userId: penggunaId["Abdullah Hakim"], position: "Ketua Umum", sortOrder: 0, canSign: true },
    { ...masa, memberId: id["Hasan Mubarok"]!, userId: penggunaId["Hasan Mubarok"], position: "Wakil Ketua", sortOrder: 1, accessRole: "ketua" },
    { ...masa, memberId: id["Siti Rahmawati"]!, userId: penggunaId["Siti Rahmawati"], position: "Sekretaris", sortOrder: 1, canSign: true, accessRole: "sekretaris" },
    { ...masa, memberId: id["Fauzan Azhari"]!, userId: penggunaId["Fauzan Azhari"], position: "Bendahara", sortOrder: 1, accessRole: "bendahara" },
    { ...masa, memberId: id["Yusuf Ramadhan"]!, divisionId: divisi[1]!.id, position: "Koordinator", sortOrder: 0 },
    { ...masa, memberId: id["Nur Aisyah"]!, userId: penggunaId["Nur Aisyah"], divisionId: divisi[2]!.id, position: "Koordinator", sortOrder: 0, accessRole: "divisi" },
  ]);

  // Dua anggota punya usaha lengkap (syarat ikut Program Sinergi)
  await ensureBucket(SLUG);
  const tempat = { provinceId: acuan!.province_id, regencyId: acuan!.id, districtId: acuan!.kecamatan };
  for (const [pemilik, nama, bidang, keterangan, warna, sedia, cari] of [
    ["Ahmad Zulkifli", "Konveksi Amanah", "Manufaktur & Pengolahan", "Membuat seragam, jaket, dan kaus untuk sekolah dan komunitas.", "#0f766e", "Seragam", "Katering"],
    ["Nur Aisyah", "Dapur Aisyah", "Perdagangan, Ritel & F&B", "Katering harian dan paket konsumsi acara.", "#b45309", "Katering", "Konsultasi kesehatan"],
  ] as const) {
    const berkas = `members/contoh-${nama.toLowerCase().replace(/\W+/g, "-")}.png`;
    const huruf = nama[0];
    await uploadFile(SLUG, berkas, await sharp(Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="${warna}"/><text x="200" y="270" font-family="Helvetica" font-size="200" font-weight="700" fill="#fff" text-anchor="middle">${huruf}</text></svg>`)).png().toBuffer(), "image/png");
    const [kontak] = await db.insert(contacts).values({ phone: "+6281200000900", whatsapp: "+6281200000900" }).returning({ id: contacts.id });
    const [alamat] = await db.insert(addresses).values({ label: "usaha", detail: "Jl. Contoh No. 2", ...tempat }).returning({ id: addresses.id });
    await db.insert(memberBusinesses).values({
      memberId: id[pemilik]!, name: nama, sector: bidang, category: "Produsen", description: keterangan,
      logoUrl: publicUrl(SLUG, berkas), coverUrl: publicUrl(SLUG, berkas), legality: "CV", position: "Direktur", businessFields: [bidang], employees: "5-10", branches: "Tidak Ada", revenue: "Dibawah 500jt", offeredTags: [sedia], neededTags: [cari], contactId: kontak!.id, addressId: alamat!.id,
    });
  }
  await isiKonten(SLUG, tenant!.id, tenantDb, id, tempat);
  return { password };
}

if (process.argv[1]?.endsWith("organisasi-contoh.ts")) {
  if (process.argv.includes("--hapus")) { await hapusOrganisasi(); console.log("Organisasi contoh dihapus."); }
  else { await buatOrganisasi(); console.log(`Organisasi contoh "${SLUG}" siap.`); }
  process.exit(0);
}
