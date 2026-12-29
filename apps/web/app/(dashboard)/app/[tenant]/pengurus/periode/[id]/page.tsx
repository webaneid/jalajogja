import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";
import { getTerm } from "@/lib/officer-term.server";
import { TERM_STATUS_LABEL } from "@/lib/officer-term";
import { PROGRAMS } from "@/lib/activities";
import { budgetTotal, PH_LABEL, rupiah, scheduleLabel } from "@/lib/work-program";
import { hasProgramAccess, programScope } from "@/lib/work-program-access.server";
import { listPrograms, officerNames } from "@/lib/work-program-data.server";
import { StatusBadge } from "@/components/program-kerja/status-badge";

const date = (d: string | null) => d
  ? new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
  : "belum ditentukan";
const roman = (id: number) => PROGRAMS.find((p) => p.id === id)?.roman ?? "";
const button = "rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted/40";

/** Satu periode utuh: divisi, pengurus, dan program kerjanya. Program disaring menurut ADR-0013. */
export default async function Page({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "pengurus")) redirect(`/app/${slug}/dashboard`);

  const tc = createTenantDb(slug);
  const term = await getTerm(tc, id);
  if (!term) notFound();

  const scope = await programScope(tc, access.tenantUser);
  const [programs, officers, divisions] = await Promise.all([
    hasProgramAccess(scope) ? listPrograms(tc, scope, term.id) : [],
    officerNames(tc, term.id),
    tc.db.select({ id: tc.schema.divisions.id, name: tc.schema.divisions.name }).from(tc.schema.divisions)
      .where(eq(tc.schema.divisions.termId, term.id)).orderBy(asc(tc.schema.divisions.sortOrder), asc(tc.schema.divisions.name)),
  ]);
  const active = officers.filter((o) => o.isActive);
  const groups = [{ id: null as string | null, name: PH_LABEL }, ...divisions]
    .map((d) => ({
      ...d,
      officers: active.filter((o) => o.divisionId === d.id),
      programs: programs.filter((p) => p.divisionId === d.id),
    }))
    .filter((d) => d.id !== null || d.officers.length > 0 || d.programs.length > 0);
  const budget = programs.reduce((sum, p) => sum + budgetTotal(p.budget), 0);

  return (
    <div className="max-w-5xl space-y-6 p-4 md:p-6">
      <div className="space-y-2">
        <Link href={`/app/${slug}/pengurus/periode`} className="text-sm text-muted-foreground hover:text-foreground">← Periode</Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{term.name}</h1>
            <p className="text-sm text-muted-foreground">{date(term.startDate)} — {date(term.endDate)} · {TERM_STATUS_LABEL[term.status]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/app/${slug}/pengurus?term=${term.id}`} className={button}>Pengurus</Link>
            <Link href={`/app/${slug}/pengurus/periode/${term.id}/divisi`} className={button}>Divisi</Link>
            {canManageMembership(access.tenantUser) && <Link href={`/app/${slug}/pengurus/periode/${term.id}/atur`} className={button}>Atur</Link>}
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {divisions.length} divisi · {active.length} jabatan terisi
        {scope.seeAll && ` · ${programs.length} program kerja · ${programs.filter((p) => p.done > 0).length} sudah ada pelaksanaan · rencana anggaran ${rupiah(budget)}`}
      </p>

      {/* Rekap hanya untuk yang melihat semua divisi — selain itu angkanya menyesatkan */}
      {scope.seeAll && (
        <section className="space-y-2">
          <h2 className="font-semibold">Cakupan Renstra</h2>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {PROGRAMS.map((p) => {
              const count = programs.filter((x) => x.program === p.id).length;
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span>{p.roman}. {p.name}</span>
                  <span className={count ? "shrink-0 font-medium" : "shrink-0 text-amber-700"}>
                    {count ? `${count} program` : "belum ada"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">Divisi</h2>
        {groups.length === 0 && <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">Belum ada divisi.</p>}
        {groups.map((g) => (
          <div key={g.id ?? "ph"} className="rounded-lg border border-border p-4">
            <h3 className="font-medium">{g.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {g.officers.length ? g.officers.map((o) => `${o.name} (${o.position})`).join(", ") : "Belum ada pengurus."}
            </p>
            {(scope.seeAll || (scope.activeTermId === term.id && (scope.own.includes(g.id) || (!!g.id && scope.below.includes(g.id))))) && (
              <ul className="mt-3 divide-y divide-border border-t border-border">
                {g.programs.length === 0 && <li className="pt-3 text-sm text-muted-foreground">Belum ada program kerja.</li>}
                {g.programs.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/${slug}/program-kerja/${p.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm hover:bg-muted/30">
                      <span className="min-w-0">
                        <span className="font-medium">{p.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          Program {roman(p.program)} · {scheduleLabel(p.startMonth, p.endMonth)}
                          {(p.done > 0 || p.status === "approved") && ` · terlaksana ${p.done} dari ${p.frequency}`}
                        </span>
                      </span>
                      <StatusBadge status={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
