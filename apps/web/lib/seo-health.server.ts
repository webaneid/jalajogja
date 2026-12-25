import "server-only";
import { createTenantDb, getSettings, db, tenantMemberships, memberBusinesses } from "@jalajogja/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { PUBLIC_DIRECTORY_MEMBER_STATUSES } from "./membership-statuses";
import { isThinDescription } from "./seo";

export type SeoHealthItem = { label: string; count: number | null; ok: boolean; hint: string; href: string };

/** Pemeriksaan sederhana isian yang paling memengaruhi tampilan di mesin pencari. Hanya data tenant ini. */
export async function getSeoHealth(slug: string, tenantId: string): Promise<SeoHealthItem[]> {
  const client = createTenantDb(slug);
  const { db: tdb, schema } = client;
  const empty = (c: unknown) => sql`coalesce(trim(${c}), '') = ''`;
  const count = sql<number>`count(*)::int`;

  const [general, posts, products, events, businesses] = await Promise.all([
    getSettings(client, "general"),
    tdb.select({
      noCover: sql<number>`count(*) filter (where ${schema.posts.coverId} is null)::int`,
    }).from(schema.posts).where(eq(schema.posts.status, "published")),
    tdb.select({ count }).from(schema.products).where(and(eq(schema.products.status, "active"), empty(schema.products.description))),
    tdb.select({ count }).from(schema.events).where(and(eq(schema.events.status, "published"), empty(schema.events.location))),
    db.select({ description: memberBusinesses.description }).from(memberBusinesses)
      .innerJoin(tenantMemberships, and(
        eq(tenantMemberships.memberId, memberBusinesses.memberId),
        eq(tenantMemberships.tenantId, tenantId),
        inArray(tenantMemberships.status, [...PUBLIC_DIRECTORY_MEMBER_STATUSES]),
      ))
      .where(eq(memberBusinesses.isActive, true)),
  ]);

  const flag = (label: string, filled: unknown, hint: string, href: string): SeoHealthItem =>
    ({ label, count: null, ok: !!filled, hint, href });
  const many = (label: string, n: number, hint: string, href: string): SeoHealthItem =>
    ({ label, count: n, ok: n === 0, hint, href });
  const app = `/app/${slug}`;

  return [
    flag("Deskripsi Singkat organisasi", general.site_description, "Dipakai sebagai cadangan deskripsi semua halaman.", `${app}/settings/general`),
    flag("Logo organisasi", general.logo_url, "Dipakai di hasil pencarian, gambar share, dan ikon.", `${app}/settings/general`),
    many("Artikel tanpa gambar utama", posts[0]?.noCover ?? 0, "Tanpa gambar, artikel sulit muncul di Google Discover.", `${app}/website/posts`),
    many("Produk tanpa deskripsi", products[0]?.count ?? 0, "Deskripsi dipakai Google dan umpan produk.", `${app}/toko/produk`),
    many("Event tanpa tempat", events[0]?.count ?? 0, "Tanpa tempat, event tidak bisa tampil sebagai acara di Google.", `${app}/event`),
    many("Usaha anggota berdeskripsi sangat pendek", businesses.filter((b) => isThinDescription(b.description)).length,
      "Halamannya tidak didaftarkan ke Google sampai deskripsinya minimal 30 huruf.", `${app}/members`),
  ];
}
