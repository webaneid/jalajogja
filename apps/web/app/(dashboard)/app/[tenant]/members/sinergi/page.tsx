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
    <div className="max-w-3xl space-y-8 p-6">
      <section className="space-y-3">
        <div>
          <h1 className="text-lg font-semibold">Ringkasan Sinergi</h1>
          <p className="text-sm text-muted-foreground">Yang paling banyak dicari anggota, dan berapa anggota di organisasi ini yang menyediakannya.</p>
        </div>
        {summary.length === 0 ? (
          <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Belum ada anggota yang mengisi kebutuhan.</p>
        ) : (
          <table className="w-full overflow-hidden rounded-lg border border-border text-sm">
            <thead className="bg-muted/40 text-left">
              <tr><th className="p-2 font-medium">Dicari</th><th className="p-2 text-right font-medium">Pencari</th><th className="p-2 text-right font-medium">Penyedia</th></tr>
            </thead>
            <tbody>
              {summary.map((r) => (
                <tr key={r.term} className="border-t border-border">
                  <td className="p-2">{r.term}{r.providers === 0 && <span className="ml-2 text-xs text-amber-700">belum ada penyedia</span>}</td>
                  <td className="p-2 text-right">{r.seekers}</td>
                  <td className="p-2 text-right">{r.providers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Siapa mencari apa ({needs.length})</h2>
        {needs.map((n) => (
          <div key={n.key} className="rounded-lg border border-border p-3 text-sm">
            <p className="font-medium">{n.title}</p>
            <p className="text-xs text-muted-foreground">
              {n.source === "pribadi" ? "Anggota" : resolveEkosistemModuleLabel(n.source, labels)} · {n.ownerName}
            </p>
            <p>Mencari: <span className="font-medium">{n.terms.join(", ")}</span></p>
          </div>
        ))}
      </section>
    </div>
  );
}
