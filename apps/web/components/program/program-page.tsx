import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { createTenantDb, db, tenants } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { splitPostBodySegments } from "@/lib/post-body-segments";
import { getCategories, getPublishedProgram, listListings, programCover, publicCards } from "@/lib/sinergi-program.server";
import { getEnabledEkosistemModules } from "@/lib/ekosistem-modules.server";
import { Gallery } from "@/components/gallery/gallery";
import { getVariantUrl } from "@/lib/image-processor";
import { programMember } from "@/lib/sinergi-program-member.server";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { turnstileSiteKey } from "@/lib/turnstile.server";
import { ProgramPublic } from "./program-public";

/** Halaman publik satu Program Sinergi, dipanggil dari rute tangkap-semua. */
export async function ProgramPage({ slug, programSlug, baseUrl }: { slug: string; programSlug: string; baseUrl: string }) {
  const [tenant] = await db.select({ id: tenants.id, slug: tenants.slug, tenantType: tenants.tenantType })
    .from(tenants).where(and(eq(tenants.slug, slug), eq(tenants.isActive, true))).limit(1);
  const program = tenant ? await getPublishedProgram(tenant.id, programSlug) : null;
  if (!tenant || !program) notFound();

  const [categories, cards, coverUrl, modules] = await Promise.all([
    getCategories(program.id), publicCards(tenant, program.id), programCover(slug, program.coverId),
    getEnabledEkosistemModules(createTenantDb(slug)),
  ]);
  const segments = splitPostBodySegments(program.content, { tenantSlug: slug, baseUrl });

  const session = await auth.api.getSession({ headers: await headers() });
  const member = session?.user ? await programMember(slug, session.user.id) : null;
  const joined = !!member && (await listListings(program.id, member.memberId)).length > 0;
  const { siteName } = await getTenantSeoBase(slug);
  // Lewat halaman login supaya tujuan tidak hilang (layout /akun hanya mengingat /akun); yang sudah login diteruskan
  const joinHref = `${baseUrl}/login?redirect=${encodeURIComponent(`${baseUrl}/akun/sinergi/program`)}`;

  return (
    <article className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <header className="space-y-3">
        <h1 className="text-2xl md:text-4xl font-bold leading-tight">{program.title}</h1>
        {program.excerpt && <p className="max-w-3xl text-muted-foreground md:text-lg">{program.excerpt}</p>}
        <div className="flex flex-wrap gap-2">
          <a href="#kebutuhan" className="btn btn-primary btn-md">Tidak menemukan yang dicari?</a>
          <a href={joinHref} className="btn btn-outline-dark btn-md">
            {joined ? "Ubah keikutsertaan saya" : `Anggota ${siteName}? Ikut program ini`}
          </a>
        </div>
      </header>
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" className="w-full max-h-[420px] rounded-xl object-cover" />
      )}
      {segments.length > 0 && (
        <div className="max-w-3xl space-y-6">
          {segments.map((seg, i) =>
            seg.type === "gallery" ? (
              <Gallery key={seg.key} items={seg.items} config={{ layout: "grid", columns: 3 }} param={seg.key} />
            ) : (
              <div key={i}
                className="prose prose-sm max-w-none [&_p]:my-3 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-primary [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: seg.html }} />
            ),
          )}
        </div>
      )}
      <ProgramPublic slug={slug} baseUrl={baseUrl} programSlug={program.slug} showBusinessLink={modules.usaha}
        categories={categories} turnstileKey={turnstileSiteKey()}
        cards={cards.map((c) => ({
          ...c,
          coverUrl: getVariantUrl(c.coverUrl, "thumbnail") || null,
          // Sama dengan arsip usaha: pemilik tidak disebut bila modul Usaha dimatikan
          ownerName: modules.usaha ? c.ownerName : null,
          ownerPhoto: modules.usaha ? c.ownerPhoto : null,
        }))} />
    </article>
  );
}
