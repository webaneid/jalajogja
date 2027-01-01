// Isi Dashboard Anggota; dipakai juga statistik per PC IKPM (IKPM Pusat). PEMANGGIL wajib sudah memeriksa izin.
import Link from "next/link";
import { Users, UserRoundSearch, UserX, UserPlus, PhoneOff, MapPinOff } from "lucide-react";
import { eq } from "drizzle-orm";
import { createTenantDb, db, getSetting, members } from "@jalajogja/db";
import type { MembershipConfigData } from "@/app/(dashboard)/app/[tenant]/settings/actions";
import type { getTenantAccess } from "@/lib/tenant";
import { membersHref } from "@/lib/members-list-url";
import { getPendingMembers } from "@/lib/member-pending.server";
import { getMemberDashboard } from "@/lib/member-dashboard.server";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { StatCard } from "@/components/dashboard/stat-card";
import { MemberSummary } from "@/components/members/member-summary";
import { PetaSebaran } from "@/components/statistik/peta-sebaran";
import { computeMemberStatistics } from "@/lib/member-statistics.server";
import { computePetaSebaran } from "@/lib/peta-sebaran.server";
import { getMemberSummary } from "@/lib/member-summary.server";
import { getTaxonomyOverrides } from "@/lib/taxonomy-overrides.server";
import { TrendCard } from "@/components/dashboard/trend-card";

export async function MemberDashboardView({ slug, access, cabangId, header }: {
  slug:      string;
  access:    NonNullable<Awaited<ReturnType<typeof getTenantAccess>>>;
  cabangId?: string;
  header:    React.ReactNode;
}) {
  const base = `/app/${slug}/members`;
  const list = membersHref(slug, { pc: cabangId });
  let pending = await getPendingMembers(access.tenant.id, access.tenant.tenantType, slug);
  if (cabangId && pending.length) {
    const here = new Set((await db.select({ id: members.id }).from(members).where(eq(members.primaryCabangRefId, cabangId))).map((m) => m.id));
    pending = pending.filter((p) => here.has(p.id));
  }
  const tenantDb = createTenantDb(slug);
  const [modules, labels] = await Promise.all([getEnabledEkosistemModules(tenantDb), getEkosistemModuleLabels(tenantDb)]);

  const forum = access.tenant.tenantType === "forum";
  const config = forum ? await getSetting<MembershipConfigData>(tenantDb, "membership_config", "forum") : null;

  const { sum, angkatan, latest, directory, growth, unnumbered } = await getMemberDashboard(
    access.tenant.id, pending.map((p) => p.id), modules, forum, config?.membershipNumberFormat ?? null, cabangId,
  );

  // Key peta memang terlihat di browser; dibatasi domain + kuota di Google Cloud (docs/rencana-peta.md § 4)
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  const [stats, extra, taxonomy, petaLayers] = await Promise.all([
    computeMemberStatistics(access.tenant.id, cabangId),
    getMemberSummary(access.tenant.id, cabangId),
    getTaxonomyOverrides(tenantDb),
    mapsKey ? computePetaSebaran(access.tenant.id, modules, labels, cabangId) : [],
  ]);

  const maxAngkatan = Math.max(1, ...angkatan.map((a) => a.n));
  const num = (n: number) => n.toLocaleString("id-ID");

  return (
    <div className="p-6 space-y-6">
      {header}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Anggota" value={num(sum.total)} icon={Users} href={list} />
        <StatCard label="Menunggu (Pending)" value={num(pending.length)} icon={UserRoundSearch} href={cabangId ? undefined : `${base}/pending`}
          tone={pending.length ? "warning" : "neutral"} />
        <StatCard label="Belum klaim akun" value={num(sum.unclaimed)} icon={UserX} href={membersHref(slug, { pc: cabangId, unclaimed: true })} />
        <StatCard label="Masuk 30 hari terakhir" value={num(sum.recent)} icon={UserPlus} tone="positive" />
        <StatCard label="Tanpa nomor HP" value={num(sum.noPhone)} icon={PhoneOff} />
        <StatCard label="Tanpa alamat" value={num(sum.noAddress)} icon={MapPinOff} />
      </div>

      <TrendCard
        title="Kenaikan Anggota"
        data={growth}
        series={[{ label: "Total anggota", color: "#2563eb" }, { label: "Anggota baru", color: "#16a34a" }]}
        format="number"
        emptyText="Belum ada anggota bernomor induk."
      />
      <p className="-mt-4 text-xs text-muted-foreground">
        Dihitung dari nomor induk {forum ? "forum" : "IKPM"}, sudah maupun belum klaim akun.
        {unnumbered > 0 && ` ${num(unnumbered)} orang belum bernomor, tidak ikut grafik.`}
      </p>

      {mapsKey && petaLayers.length > 0 && (
        <PetaSebaran layers={petaLayers} apiKey={mapsKey} mapId={process.env.GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID"} />
      )}

      {directory.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {directory.map((d) => (
            <div key={d.key} className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">{resolveEkosistemModuleLabel(d.key, labels)}</p>
              <p className="text-xl font-bold">{num(d.n)}</p>
              <p className="text-xs text-muted-foreground">milik {num(d.owners)} anggota</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-3 text-sm font-semibold">Sebaran angkatan</h2>
          <ul className="max-h-80 space-y-1.5 overflow-y-auto">
            {angkatan.map((a) => (
              <li key={a.year ?? "kosong"} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-muted-foreground">{a.year ?? "Belum diisi"}</span>
                <span className="h-2 flex-1 rounded-full bg-muted">
                  <span className="block h-2 rounded-full bg-primary" style={{ width: `${(a.n / maxAngkatan) * 100}%` }} />
                </span>
                <span className="w-10 shrink-0 text-right tabular-nums">{num(a.n)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-3 text-sm font-semibold">Terbaru masuk</h2>
          <ul className="divide-y divide-border">
            {latest.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <Link href={`${base}/${m.id}`} className="hover:text-primary hover:underline">{m.name}</Link>
                <span className="text-xs text-muted-foreground">
                  {m.createdAt?.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <MemberSummary stats={stats} extra={extra} modules={modules} labels={labels} taxonomy={taxonomy} />
    </div>
  );
}
