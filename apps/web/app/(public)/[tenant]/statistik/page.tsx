import { notFound } from "next/navigation";
import { eq }        from "drizzle-orm";
import { db, tenants, createTenantDb } from "@jalajogja/db";
import { generateMetadata as buildMetadata } from "@/lib/seo";
import { getTenantSeoBase } from "@/lib/tenant-seo";
import { getPageSeoOverride } from "@/lib/get-page-seo-override";
import type { Metadata } from "next";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { computeMemberStatistics } from "@/lib/member-statistics.server";
import { StatistikSections } from "@/components/statistik/statistik-sections";
import { PetaSebaran } from "@/components/statistik/peta-sebaran";
import { computePetaSebaran } from "@/lib/peta-sebaran.server";
import { isActiveTenant } from "@/lib/tenant-active";

export const revalidate = 300;

type Params = Promise<{ tenant: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant: slug } = await params;
  if (!(await isActiveTenant(slug))) return {};
  const base = await getTenantSeoBase(slug);
  const override = await getPageSeoOverride(createTenantDb(slug), slug, "statistik");
  return buildMetadata({
    title:         override?.metaTitle || "Statistik Anggota",
    description:   override?.metaDesc || undefined,
    ogTitle:       override?.ogTitle || undefined,
    ogDescription: override?.ogDescription || undefined,
    siteName:      base.siteName,
    siteDescription: base.description,
    twitterSite: base.twitterSite,
    ogImageUrl:    override?.ogImageUrl || base.shareImage,
    canonicalUrl:  `${base.baseUrl}/statistik`,
    robots:        override?.robots || undefined,
  });
}

export default async function StatistikPage({ params }: { params: Params }) {
  const { tenant: slug } = await params;

  const [tenant] = await db
    .select({ id: tenants.id, name: tenants.name, isActive: tenants.isActive })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  if (!tenant?.isActive) notFound();

  // Modul ekosistem aktif tenant ini — breakdown Usaha/Pesantren/Profesional hilang kalau
  // modulnya dimatikan admin (lib/ekosistem-modules.ts). Query tetap jalan seperti biasa
  // (data global tidak pernah dihapus), cuma blok render-nya yang digate di StatistikSections.
  const tenantClient = createTenantDb(slug);
  const [enabledModules, moduleLabels] = await Promise.all([
    getEnabledEkosistemModules(tenantClient),
    getEkosistemModuleLabels(tenantClient),
  ]);

  // Peta hanya kalau key tersedia. Key peta memang terlihat di browser — pengamannya pembatasan
  // domain + API + kuota harian di Google Cloud (docs/rencana-peta.md § 4).
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  const [data, petaLayers] = await Promise.all([
    computeMemberStatistics(tenant.id),
    mapsKey ? computePetaSebaran(tenant.id, enabledModules, moduleLabels) : [],
  ]);

  const subtitleModuleLabels = (["pesantren", "usaha", "profesional"] as const)
    .map((m) => resolveEkosistemModuleLabel(m, moduleLabels).toLowerCase());
  const subtitleModules = subtitleModuleLabels.length > 1
    ? `${subtitleModuleLabels.slice(0, -1).join(", ")}, dan ${subtitleModuleLabels[subtitleModuleLabels.length - 1]}`
    : subtitleModuleLabels.join("");

  return (
    <div className="py-10">
      <div className="max-w-7xl mx-auto px-4 space-y-12">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Statistik</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Data statistik anggota, {subtitleModules} {tenant.name}
          </p>
        </div>

        {mapsKey && petaLayers.length > 0 && (
          <PetaSebaran layers={petaLayers} apiKey={mapsKey} mapId={process.env.GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID"} />
        )}

        <StatistikSections data={data} enabledModules={enabledModules} moduleLabels={moduleLabels} />
      </div>
    </div>
  );
}
