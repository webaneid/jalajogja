import Link from "next/link";
import { redirect } from "next/navigation";
import { createTenantDb, getSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";
import { parseTermYears, TERM_YEARS_KEY } from "@/lib/officer-term";
import { TermForm } from "@/components/pengurus/term-form";

export default async function Page({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/pengurus`);

  const tenantDb = createTenantDb(slug);
  const years = parseTermYears(await getSetting(tenantDb, TERM_YEARS_KEY, "general"));
  const terms = await listTerms(tenantDb);

  return (
    <div className="space-y-5 p-6">
      <Link href={`/app/${slug}/pengurus/periode`} className="text-sm text-muted-foreground hover:text-foreground">← Periode</Link>
      <h1 className="text-xl font-semibold">Periode Baru</h1>
      <TermForm slug={slug} sources={terms.map((t) => ({ id: t.id, name: t.name }))} years={years} />
    </div>
  );
}
