import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canDelete, canEdit, hasReadAccess } from "@/lib/permissions";
import { getCategories, getProgramById, listInquiries, listListings, programCover } from "@/lib/sinergi-program.server";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { ProgramForm } from "@/components/program/program-form";
import { AdminListings } from "@/components/program/admin-listings";
import { InquiryList } from "@/components/program/inquiry-list";

export default async function ProgramDetailPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);
  const program = await getProgramById(access.tenant.id, id);
  if (!program) notFound();

  const [categories, listings, inquiries, coverUrl, baseUrl] = await Promise.all([
    getCategories(program.id), listListings(program.id), listInquiries(program.id),
    programCover(slug, program.coverId), resolveBaseUrl(slug),
  ]);
  const ogImageUrl = await programCover(slug, program.seo.ogImageId ?? null);
  const editable = canEdit(access.tenantUser, "anggota");

  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-8">
      <div>
        <Link href={`/app/${slug}/members/sinergi/program`} className="text-sm text-muted-foreground hover:text-foreground">← Program Sinergi</Link>
        <h1 className="mt-2 text-2xl font-bold">{program.title}</h1>
        {program.status === "published" && (
          <p className="text-sm text-muted-foreground">
            Link untuk disebar: <a href={`${baseUrl}/${program.slug}`} target="_blank" rel="noreferrer" className="underline">{baseUrl}/{program.slug}</a>
          </p>
        )}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Peserta</h2>
        <AdminListings slug={slug} programId={program.id} categories={categories} listings={listings} editable={editable} />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Permintaan pencarian (6 bulan)</h2>
        <InquiryList inquiries={inquiries} removeSlug={editable ? slug : undefined} />
      </section>

      {editable && (
        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="font-semibold">Pengaturan program</h2>
          <ProgramForm
            slug={slug}
            programId={program.id}
            canDeleteProgram={canDelete(access.tenantUser, "anggota")}
            initial={{
              title: program.title, slug: program.slug, excerpt: program.excerpt ?? "", content: program.content,
              coverId: program.coverId, coverUrl, status: program.status, categories,
              seo: { ...program.seo, ogImageUrl },
            }}
          />
        </section>
      )}
    </div>
  );
}
