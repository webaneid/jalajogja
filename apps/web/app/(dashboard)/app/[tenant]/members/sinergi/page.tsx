import { ResponsiveTable } from "@/components/ui/responsive-table";
import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { createTenantDb } from "@jalajogja/db";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { getNeedSummary } from "@/lib/need-board.server";
import { getTenantNeeds } from "@/lib/sinergi.server";

export const dynamic = "force-dynamic";

export default async function SinergiRingkasanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "anggota")) {
    return <p className="p-6 text-sm text-muted-foreground">Anda tidak punya akses ke data anggota.</p>;
  }
  const tenantClient = createTenantDb(slug);
  const [modules, labels] = await Promise.all([getEnabledEkosistemModules(tenantClient), getEkosistemModuleLabels(tenantClient)]);
  const [summary, needs] = await Promise.all([getNeedSummary(access.tenant.id), getTenantNeeds(access.tenant.id, null, modules)]);

  return (
    <div className="space-y-8 p-4 md:p-6">
      <section className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold">Ringkasan Sinergi</h1>
          <p className="text-sm text-muted-foreground">Yang paling banyak dicari anggota, dan berapa anggota di organisasi ini yang menyediakannya.</p>
        </div>
        <ResponsiveTable
          rows={summary} rowKey={(r) => r.term} empty="Belum ada anggota yang mengisi kebutuhan."
          columns={[
            { key: "term", header: "Dicari", card: "title", className: "min-w-44", cell: (r) => <>{r.term}{r.providers === 0 && <span className="ml-2 text-xs font-normal text-amber-700">belum ada penyedia</span>}</> },
            { key: "seekers", header: "Pencari", cell: (r) => r.seekers },
            { key: "providers", header: "Penyedia", cell: (r) => r.providers },
          ]}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Siapa mencari apa ({needs.length})</h2>
        <ResponsiveTable
          rows={needs} rowKey={(n) => n.key} empty="Belum ada anggota yang mengisi kebutuhan."
          columns={[
            { key: "title", header: "Judul", card: "title", className: "min-w-44", cell: (n) => <span className="font-medium">{n.title}</span> },
            { key: "source", header: "Sumber", cell: (n) => <span className="text-muted-foreground">{n.source === "pribadi" ? "Anggota" : resolveEkosistemModuleLabel(n.source, labels)}</span> },
            { key: "owner", header: "Pemilik", cell: (n) => <span className="text-muted-foreground">{n.ownerName}</span> },
            { key: "terms", header: "Mencari", cell: (n) => <span className="font-medium">{n.terms.join(", ")}</span> },
          ]}
        />
      </section>
    </div>
  );
}
