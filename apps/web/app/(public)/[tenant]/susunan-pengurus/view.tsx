// Susunan pengurus publik — docs/rencana-pengurus-periode.md § 8. Hanya foto, nama, jabatan.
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
  // Periode berjalan: yang sudah dikeluarkan dari organisasi tidak tampil. Periode selesai = riwayat apa adanya.
  const stillMember = term?.status === "active" && officers.length
    ? new Set((await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
        .where(and(eq(tenantMemberships.tenantId, tenant.id), inArray(tenantMemberships.memberId, officers.map((o) => o.memberId))))).map((r) => r.id))
    : null;

  // Satu baris per angka Urutan Tampil
  const rows = new Map<number, typeof officers>();
  for (const o of officers.filter((x) => !stillMember || stillMember.has(x.memberId))) rows.set(o.sortOrder, [...(rows.get(o.sortOrder) ?? []), o]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="text-2xl font-bold">Susunan Pengurus</h1>
        <p className="mt-1 text-sm text-muted-foreground">{tenant.name}</p>
        {term && (
          <div className="mx-auto mt-4 max-w-xs text-left">
            <TermSelect terms={terms.map((t) => ({ path: t.path, label: `${t.name} (${t.path})` }))} value={term.path} />
          </div>
        )}
      </header>

      {rows.size === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Susunan pengurus belum tersedia.</p>
      ) : (
        <div className="space-y-4">
          {[...rows].map(([order, list]) => (
            <ul key={order} className="flex flex-wrap justify-center gap-4">
              {list.map((o) => {
                const p = person.get(o.memberId);
                return (
                  <li key={o.id} className="flex w-[calc(50%-0.5rem)] flex-col border border-border bg-card text-center lg:w-[calc(20%-0.8rem)]">
                    <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-muted text-4xl font-semibold text-muted-foreground">
                      {p?.photoUrl
                        ? <img src={p.photoUrl} alt={p.name} className="h-full w-full object-cover object-top" />
                        : (p?.name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="w-full min-w-0 p-3">
                      <p className="font-semibold leading-snug">{p?.name ?? "—"}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{o.position}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
}
