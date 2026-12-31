import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createTenantDb, getSetting } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";
import { FoundedYearForm } from "@/components/pengurus/founded-year-form";
import { FOUNDED_YEAR_KEY } from "@/lib/officer-history";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";

const date = (d: string | null) => d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "belum ditentukan";

export default async function PeriodePage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);
  const canManage = canManageMembership(access.tenantUser);
  const terms = await listTerms(createTenantDb(slug));
  const founded = await getSetting<number | null>(createTenantDb(slug), FOUNDED_YEAR_KEY, "general");

  return (
    <ListPage title="Periode Kepengurusan" description="Satu periode aktif. Periode yang selesai tetap tersimpan."
      actions={<>{canManage && (
          <Link href={`/app/${slug}/pengurus/periode/baru`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Periode Baru
          </Link>
        )}</>}>
      {canManage && <FoundedYearForm slug={slug} year={founded ?? null} />}

      <ResponsiveTable
        rows={terms} rowKey={(t) => t.id} href={(t) => `/app/${slug}/pengurus/periode/${t.id}`} empty="Belum ada periode."
        columns={[
          { key: "name", header: "Periode", card: "title", className: "min-w-44", cell: (t) => <span className="font-medium">{t.name}</span> },
          { key: "date", header: "Masa", cell: (t) => <span className="whitespace-nowrap text-muted-foreground">{date(t.startDate)} — {date(t.endDate)}</span> },
          { key: "status", header: "Status", cell: (t) => <span className={t.status === "active" ? "rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800" : "rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"}>{TERM_STATUS_LABEL[t.status]}</span> },
          { key: "actions", header: "", card: "actions", cell: (t) => (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Link href={`/app/${slug}/pengurus/periode/${t.id}`} className="text-primary hover:underline">Ringkasan</Link>
              <Link href={`/app/${slug}/pengurus/periode/${t.id}/divisi`} className="text-primary hover:underline">Divisi</Link>
              <Link href={`/app/${slug}/pengurus?term=${t.id}`} className="text-primary hover:underline">Pengurus</Link>
              {canManage && <Link href={`/app/${slug}/pengurus/periode/${t.id}/atur`} className="text-primary hover:underline">Atur</Link>}
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
