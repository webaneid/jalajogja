import Link from "next/link";
import { redirect } from "next/navigation";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import { listTerms } from "@/lib/officer-term.server";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";

const date = (d: string | null) => d ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "belum ditentukan";

export default async function PeriodePage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);
  const canManage = canManageMembership(access.tenantUser);
  const terms = await listTerms(createTenantDb(slug));

  return (
    <div className="max-w-3xl space-y-5 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Periode Kepengurusan</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Satu periode aktif. Periode yang selesai tetap tersimpan.</p>
        </div>
        {canManage && (
          <Link href={`/app/${slug}/pengurus/periode/baru`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Periode Baru
          </Link>
        )}
      </div>

      {terms.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">Belum ada periode.</p>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {terms.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <Link href={`/app/${slug}/pengurus/periode/${t.id}`} className="text-sm font-medium hover:underline">{t.name}</Link>
                <p className="text-xs text-muted-foreground">{date(t.startDate)} — {date(t.endDate)}</p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className={t.status === "active" ? "rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800" : "rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"}>
                  {TERM_STATUS_LABEL[t.status]}
                </span>
                <Link href={`/app/${slug}/pengurus/periode/${t.id}`} className="text-primary hover:underline">Ringkasan</Link>
                <Link href={`/app/${slug}/pengurus/periode/${t.id}/divisi`} className="text-primary hover:underline">Divisi</Link>
                <Link href={`/app/${slug}/pengurus?term=${t.id}`} className="text-primary hover:underline">Pengurus</Link>
                {canManage && <Link href={`/app/${slug}/pengurus/periode/${t.id}/atur`} className="text-primary hover:underline">Atur</Link>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
