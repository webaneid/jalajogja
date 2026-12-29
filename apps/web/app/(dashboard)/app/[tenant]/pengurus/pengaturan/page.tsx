import { redirect } from "next/navigation";
import { createTenantDb, getSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership } from "@/lib/permissions";
import { parseTermYears, TERM_YEARS_KEY } from "@/lib/officer-term";
import { TermYearsForm } from "@/components/pengurus/term-years-form";

export default async function PengaturanPengurusPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!canManageMembership(access.tenantUser)) redirect(`/app/${slug}/pengurus`);

  const years = parseTermYears(await getSetting(createTenantDb(slug), TERM_YEARS_KEY, "general"));

  return (
    <div className="max-w-xl space-y-4 p-6">
      <div>
        <h1 className="text-xl font-semibold">Masa Kepengurusan</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Lama satu periode. Nanti dipakai untuk mengisi tanggal selesai saat membuat periode baru.
        </p>
      </div>
      <TermYearsForm slug={slug} initial={years} />
    </div>
  );
}
