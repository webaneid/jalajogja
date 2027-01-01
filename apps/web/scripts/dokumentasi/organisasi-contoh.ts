/**
 * Organisasi contoh untuk screenshot dokumentasi. DB LOKAL saja, seluruh isinya rekaan.
 *   bun run --preload ./scripts/stub-server-only.ts scripts/dokumentasi/organisasi-contoh.ts          → buat ulang dari nol
 *   ... organisasi-contoh.ts --hapus                                                                  → hapus bersih
 */
import { DeleteBucketCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { contacts, createTenantDb, createTenantSchemaInDb, db, generateMemberNumber, members, tenants } from "@jalajogja/db";
import { privateBucket, s3, tenantBucket } from "@/lib/minio";

const host = new URL(process.env.DATABASE_URL ?? "postgres://tidak-ada").hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) throw new Error("Hanya untuk database lokal.");

export const SLUG = "forum-contoh";
const DOMAIN_EMAIL = "contoh.test";

/** Peran pengurus yang dipakai untuk login saat mengambil gambar. */
export const PENGURUS = { owner: "Abdullah Hakim", sekretaris: "Siti Rahmawati", bendahara: "Fauzan Azhari" } as const;
export type Peran = keyof typeof PENGURUS;
export const emailPengurus = (peran: Peran) => `${peran}@${DOMAIN_EMAIL}`;

const ANGGOTA: [nama: string, gender: "male" | "female", lahir: string, lulus: number][] = [
  ["Ahmad Zulkifli", "male", "1985-03-12", 2004],
  ["Nur Aisyah", "female", "1990-07-25", 2009],
  ["Hasan Mubarok", "male", "1982-11-03", 2001],
  ["Dewi Lestari", "female", "1993-01-17", 2012],
  ["Yusuf Ramadhan", "male", "1988-09-30", 2007],
  ["Maryam Salsabila", "female", "1995-05-08", 2014],
];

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
      WHERE EXISTS (SELECT 1 FROM public.tenant_memberships t WHERE t.member_id = m.id AND t.tenant_id = ${tenant.id})
        AND NOT EXISTS (SELECT 1 FROM public.tenant_memberships t WHERE t.member_id = m.id AND t.tenant_id <> ${tenant.id})`) as unknown as
      { id: string; contact_id: string | null; home_address_id: string | null; social_media_id: string | null }[];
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
  await db.execute(sql`DELETE FROM public."user" WHERE email LIKE ${`%@${DOMAIN_EMAIL}`}`);
}

/** Hapus lalu buat dari nol. Password acak, berlaku sampai organisasi dibuat ulang. */
export async function buatOrganisasi() {
  await hapusOrganisasi();
  const password = crypto.randomUUID();
  const [tenant] = await db.insert(tenants).values({ slug: SLUG, name: "Forum Contoh Nusantara", tenantType: "forum" }).returning({ id: tenants.id });
  await createTenantSchemaInDb(db, SLUG);
  const { db: tdb, schema } = createTenantDb(SLUG);

  let urut = 0;
  const anggota = async (nama: string, gender: "male" | "female", lahir: string, lulus: number, akun?: { id: string; email: string }) => {
    urut++;
    const nomor = `+6281200000${String(urut).padStart(3, "0")}`;
    const email = akun?.email ?? `${nama.toLowerCase().replace(/\W+/g, ".")}@${DOMAIN_EMAIL}`;
    const [kontak] = await db.insert(contacts).values({ phone: nomor, whatsapp: nomor, email }).returning({ id: contacts.id });
    const [m] = await db.insert(members).values({
      name: nama, gender, birthDate: lahir, graduationYear: lulus, stambukNumber: `99${String(urut).padStart(3, "0")}`,
      memberNumber: await generateMemberNumber(db, lahir), contactId: kontak!.id, betterAuthUserId: akun?.id,
    }).returning({ id: members.id });
    await db.execute(sql`INSERT INTO public.tenant_memberships (tenant_id, member_id, status, membership_type, forum_status, membership_number, joined_at, approved_at)
      VALUES (${tenant!.id}, ${m!.id}, 'active', 'forum', 'active', ${`FCN-${String(urut).padStart(4, "0")}`}, '2026-01-10', now())`);
    return m!.id;
  };

  for (const [peran, nama] of Object.entries(PENGURUS) as [Peran, string][]) {
    const akun = { id: `contoh-${crypto.randomUUID()}`, email: emailPengurus(peran) };
    await db.execute(sql`INSERT INTO public."user" (id, name, email, email_verified, created_at, updated_at) VALUES (${akun.id}, ${nama}, ${akun.email}, true, now(), now())`);
    await db.execute(sql`INSERT INTO public.account (id, account_id, provider_id, user_id, password, created_at, updated_at) VALUES (${akun.id}, ${akun.id}, 'credential', ${akun.id}, ${await hashPassword(password)}, now(), now())`);
    const memberId = await anggota(nama, peran === "sekretaris" ? "female" : "male", "1984-04-15", 2003, akun);
    await tdb.insert(schema.users).values({ betterAuthUserId: akun.id, memberId, role: peran });
  }
  for (const a of ANGGOTA) await anggota(...a);
  return { password };
}

if (process.argv[1]?.endsWith("organisasi-contoh.ts")) {
  if (process.argv.includes("--hapus")) { await hapusOrganisasi(); console.log("Organisasi contoh dihapus."); }
  else { await buatOrganisasi(); console.log(`Organisasi contoh "${SLUG}" siap.`); }
  process.exit(0);
}
