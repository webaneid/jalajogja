import { headers } from "next/headers";
import { isOwnHost } from "@/lib/is-own-host";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, members, tenants, tenantMemberships, createTenantDb, getSetting } from "@jalajogja/db";
import { ensureTerms } from "@/lib/term-sync.server";
import { listTerms } from "@/lib/officer-term.server";
import { termPathSlugs } from "@/lib/officer-term";
import { officerInDates } from "@/lib/officer-dates";
import { listHistory } from "@/lib/officer-history.server";
import { FOUNDED_YEAR_KEY, leadersOf } from "@/lib/officer-history";
import { todayWib } from "@/lib/term-dates";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { isActiveTenant } from "@/lib/tenant-active";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { PersonCard } from "../person-card";

type Props = { params: Promise<{ tenant: string }> };
const TITLE = "Ketua dari Masa ke Masa";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  return buildMetadata({
    title: TITLE, description: `Sejarah kepemimpinan ${base.siteName} dari periode ke periode.`,
    siteName: base.siteName, siteDescription: base.description, twitterSite: base.twitterSite,
    ogImageUrl: base.shareImage, canonicalUrl: `${base.baseUrl}/susunan-pengurus/sejarah`,
  });
}

export default async function SejarahPage({ params }: Props) {
  const { tenant: slug } = await params;
  const [tenant] = await db.select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive }).from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (!tenant?.isActive) notFound();

  await ensureTerms(slug);
  const tenantDb = createTenantDb(slug);
  const { db: tdb, schema } = tenantDb;
  const terms = termPathSlugs((await listTerms(tenantDb)).filter((t) => t.status !== "draft"));
  const founded = await getSetting<number | null>(tenantDb, FOUNDED_YEAR_KEY, "general");
  const age = founded ? Number(todayWib().slice(0, 4)) - founded : 0;
  // Tautan relatif: di domain sendiri alamatnya tanpa slug
  const baseUrl = isOwnHost((await headers()).get("host") ?? "") ? `/${slug}` : "";

  const periods = await Promise.all(terms.map(async (term) => {
    const officers = await tdb.select({ id: schema.officers.id, memberId: schema.officers.memberId, position: schema.officers.position })
      .from(schema.officers).where(and(eq(schema.officers.termId, term.id), eq(schema.officers.isActive, true), ne(schema.officers.position, ""),
        term.status === "active" ? officerInDates(schema) : undefined))
      .orderBy(schema.officers.sortOrder);
    const named = await listHistory(slug, term.id);
    // Periode berjalan: yang sudah dikeluarkan dari organisasi tidak tampil (sama dengan halaman susunan)
    const stillMember = term.status === "active" && officers.length
      ? new Set((await db.select({ id: tenantMemberships.memberId }).from(tenantMemberships)
          .where(and(eq(tenantMemberships.tenantId, tenant.id), inArray(tenantMemberships.memberId, officers.map((o) => o.memberId))))).map((r) => r.id))
      : null;
    const leaders = leadersOf([
      ...officers.filter((o) => !stillMember || stillMember.has(o.memberId)).map((o) => ({ id: o.id, position: o.position, memberId: o.memberId as string | null, name: "", photoUrl: null as string | null })),
      ...named.map((n) => ({ id: n.id, position: n.position, memberId: null as string | null, name: n.name, photoUrl: n.photoUrl })),
    ]);
    const ids = leaders.flatMap((l) => l.memberId ? [l.memberId] : []);
    const found = ids.length
      ? await db.select({ id: members.id, name: members.name, photoUrl: members.photoUrl }).from(members).where(inArray(members.id, ids))
      : [];
    const person = new Map(found.map((m) => [m.id, m]));
    return {
      ...term,
      leaders: leaders.map((l) => l.memberId
        ? { ...l, name: person.get(l.memberId)?.name ?? "—", photoUrl: person.get(l.memberId)?.photoUrl ?? null }
        : l),
    };
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-10 text-center">
        <h1 className="text-2xl font-bold">{TITLE}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {tenant.name}{founded ? ` · berdiri sejak ${founded}${age > 0 ? ` (${age} tahun)` : ""}` : ""}
        </p>
      </header>

      {periods.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Sejarah kepengurusan belum tersedia.</p>
      ) : (
        <ol className="space-y-10">
          {periods.map((p) => (
            <li key={p.id} className="border-t border-border pt-6 text-center">
              <h2 className="text-lg font-semibold">{p.path.replace("-", " – ")}</h2>
              <p className="text-sm text-muted-foreground">{p.name}{p.status === "active" ? " · sedang menjabat" : ""}</p>
              {p.leaders.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">Ketua belum tercatat.</p>
              ) : (
                <ul className="mt-4 flex flex-wrap justify-center gap-4">
                  {p.leaders.map((l) => <PersonCard key={l.id} name={l.name} photoUrl={l.photoUrl} position={l.position} />)}
                </ul>
              )}
              <a href={`${baseUrl}/susunan-pengurus/${p.path}`} className="mt-4 inline-block text-sm text-primary hover:underline">
                Susunan pengurus lengkap
              </a>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
