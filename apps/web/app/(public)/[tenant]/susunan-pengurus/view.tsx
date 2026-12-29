// Susunan pengurus publik — docs/rencana-pengurus-periode.md § 8. Hanya foto, nama, jabatan.
import { headers } from "next/headers";
import { isOwnHost } from "@/lib/is-own-host";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { createTenantDb, db, members, tenantMemberships, tenants } from "@jalajogja/db";
import type { Metadata } from "next";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { isActiveTenant } from "@/lib/tenant-active";
import { listTerms } from "@/lib/officer-term.server";
import { ensureTerms } from "@/lib/term-sync.server";
import { officerInDates } from "@/lib/officer-dates";
import { termPathSlugs } from "@/lib/officer-term";
import { getPageSeoOverride } from "@/lib/get-page-seo-override";
import { officerSeoKey } from "@/lib/seo-page-keys";
import { TermSelect } from "./term-select";
import { PersonCard } from "./person-card";
import { displayOrder, divisionRows } from "@/lib/officer-board";
import { listHistory } from "@/lib/officer-history.server";

/** Periode yang boleh terlihat publik (yang akan datang tidak). Tanpa `periode` = yang sedang aktif, lalu yang terbaru. */
async function pickTerm(slug: string, periode?: string) {
  await ensureTerms(slug);
  const terms = termPathSlugs((await listTerms(createTenantDb(slug))).filter((t) => t.status !== "draft"));
  const term = periode
    ? terms.find((t) => t.path === periode)
    : terms.find((t) => t.status === "active") ?? terms[0];
  return { terms, term };
}

export async function susunanMetadata(slug: string, periode?: string): Promise<Metadata> {
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  const { term } = await pickTerm(slug, periode);
  const title = term ? `Susunan Pengurus ${term.path}` : "Susunan Pengurus";
  const override = term ? await getPageSeoOverride(createTenantDb(slug), slug, officerSeoKey(term.id)) : null;
  return buildMetadata({
    title:           override?.metaTitle || title,
    description:     override?.metaDesc || (term ? `Susunan pengurus ${base.siteName} masa jabatan ${term.path}.` : `${title} ${base.siteName}`),
    ogTitle:         override?.ogTitle ?? undefined,
    ogDescription:   override?.ogDescription ?? undefined,
    robots:          override?.robots ?? undefined,
    siteName:        base.siteName,
    siteDescription: base.description,
    twitterSite:     base.twitterSite,
    ogImageUrl:      override?.ogImageUrl ?? base.shareImage,
    // Alamat tanpa masa jabatan menunjuk ke alamat periodenya (satu isi = satu alamat resmi)
    canonicalUrl:    `${base.baseUrl}/susunan-pengurus${term ? `/${term.path}` : ""}`,
  });
}

export async function SusunanView({ slug, periode }: { slug: string; periode?: string }) {
  const [tenant] = await db.select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!tenant?.isActive) notFound();

  const { terms, term } = await pickTerm(slug, periode);
  if (periode && !term) notFound();

  const { db: tdb, schema } = createTenantDb(slug);

  const officers = term
    ? await tdb.select({
        id: schema.officers.id, memberId: schema.officers.memberId,
        position: schema.officers.position, sortOrder: schema.officers.sortOrder,
        divisionId: schema.officers.divisionId,
      }).from(schema.officers)
        .where(and(eq(schema.officers.termId, term.id), eq(schema.officers.isActive, true), ne(schema.officers.position, ""),
          term.status === "active" ? officerInDates(schema) : undefined))
        .orderBy(asc(schema.officers.sortOrder), asc(schema.officers.createdAt))
    : [];
  const people = officers.length
    ? await db.select({ id: members.id, name: members.name, photoUrl: members.photoUrl })
        .from(members).where(inArray(members.id, officers.map((o) => o.memberId)))
    : [];
  const person = new Map(people.map((p) => [p.id, p]));
  const named = term ? await listHistory(slug, term.id) : [];
  // Periode berjalan: yang sudah dikeluarkan dari organisasi tidak tampil. Periode selesai = riwayat apa adanya.
  const stillMember = term?.status === "active" && officers.length
    ? new Set((await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
        .where(and(eq(tenantMemberships.tenantId, tenant.id), inArray(tenantMemberships.memberId, officers.map((o) => o.memberId))))).map((r) => r.id))
    : null;

  const divisions = term
    ? await tdb.select({
        id: schema.divisions.id, name: schema.divisions.name,
        parentId: schema.divisions.parentId, sortOrder: schema.divisions.sortOrder,
      }).from(schema.divisions).where(eq(schema.divisions.termId, term.id))
    : [];

  // Pengurus anggota + nama yang dicatat saja; dalam satu divisi koordinator (0) paling depan
  const cards = [
    ...officers.filter((x) => !stillMember || stillMember.has(x.memberId)).map((o) => ({
      id: o.id, position: o.position, order: displayOrder(o.sortOrder), divisionId: o.divisionId,
      name: person.get(o.memberId)?.name ?? "—", photoUrl: person.get(o.memberId)?.photoUrl ?? null,
    })),
    ...named.map((n) => ({
      id: n.id, position: n.position, order: displayOrder(n.sortOrder), divisionId: null,
      name: n.name, photoUrl: n.photoUrl,
    })),
  ].sort((x, y) => x.order - y.order);
  const known = new Set(divisions.map((d) => d.id));
  // Tanpa divisi paling atas, lalu baris divisi menurut nomor urutnya
  const rows = [
    [{ key: "tanpa-divisi", title: "Pengurus", list: cards.filter((c) => !c.divisionId || !known.has(c.divisionId)) }],
    ...divisionRows(divisions).map((row) => row.map((d) => ({ key: d.id, title: d.name, list: cards.filter((c) => c.divisionId === d.id) }))),
  ].map((row) => row.filter((g) => g.list.length > 0)).filter((row) => row.length > 0);
  // Tautan relatif: di domain sendiri alamatnya tanpa slug
  const baseUrl = isOwnHost((await headers()).get("host") ?? "") ? `/${slug}` : "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-bold">{term ? `Susunan Pengurus ${term.name}` : "Susunan Pengurus"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{tenant.name}</p>
        {term && (
          <div className="mx-auto mt-4 max-w-xs text-left">
            <TermSelect terms={terms.map((t) => ({ path: t.path, label: `${t.name} (${t.path})` }))} value={term.path} />
          </div>
        )}
        {terms.length > 0 && (
          <a href={`${baseUrl}/susunan-pengurus/sejarah`} className="mt-3 inline-block text-sm text-primary hover:underline">
            Ketua dari masa ke masa
          </a>
        )}
      </header>

      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Susunan pengurus belum tersedia.</p>
      ) : (
        // @container: lebar kartu dihitung dari lebar halaman, sama di semua divisi
        <div className="@container space-y-8">
          {rows.map((row, i) => (
            <div key={row[0].key} className="flex flex-wrap items-start justify-center gap-x-4 gap-y-8">
              {row.map((g) => (
                <section key={g.key} className="max-w-full">
                  {/* Tingkat teratas: judul hanya untuk mesin pencari dan pembaca layar (§ 14).
                      w-0 min-w-full: judul panjang tidak melebarkan kolom divisinya */}
                  <h2 className={i === 0 ? "sr-only" : `mb-3 w-0 min-w-full text-center text-lg font-semibold ${row.length > 1 ? "flex min-h-14 items-end justify-center" : ""}`}>{g.title}</h2>
                  <ul className="flex flex-wrap justify-center gap-4">
                    {g.list.map((o) => <PersonCard key={o.id} name={o.name} photoUrl={o.photoUrl} position={o.position} highlight={o.order === 0}
                      width="w-[calc(50cqw-0.5rem)] lg:w-[calc(20cqw-0.8rem)]" />)}
                  </ul>
                </section>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
