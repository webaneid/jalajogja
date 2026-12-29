import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createTenantDb, getSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { getTerm } from "@/lib/officer-term.server";
import { parseTermYears, TERM_YEARS_KEY } from "@/lib/officer-term";
import { TermForm } from "@/components/pengurus/term-form";

export default async function Page({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/pengurus`);

  const tenantDb = createTenantDb(slug);
  const years = parseTermYears(await getSetting(tenantDb, TERM_YEARS_KEY, "general"));
  const term = await getTerm(tenantDb, id);
  if (!term) notFound();

  return (
    <div className="space-y-5 p-6">
      <Link href={`/app/${slug}/pengurus/periode/${term.id}`} className="text-sm text-muted-foreground hover:text-foreground">← {term.name}</Link>
      <h1 className="text-xl font-semibold">Atur Periode</h1>
      <TermForm slug={slug} term={term} years={years} />
    </div>
  );
}
