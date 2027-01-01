import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { createTenantDb, getSettings } from "@jalajogja/db";
import { getTenantAccess } from "@/lib/tenant";
import { hasReadAccess } from "@/lib/permissions";
import { PermalinkStructureForm } from "@/components/website/permalink-structure-form";
import { SectionCard } from "@/components/website/settings/section-card";
import { DesignForm, HomepageForm } from "@/components/website/settings/appearance-forms";
import { savePermalinkStructureAction } from "@/app/(dashboard)/app/[tenant]/website/actions";
import { getTenantPermalink, PERMALINK_STRUCTURES, PERMALINK_LABELS } from "@/lib/post-permalink.server";
import type { HeaderDesignId } from "@/lib/header-designs";
import type { FooterDesignId } from "@/lib/footer-designs";

export default async function WebsiteAppearancePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ instagram?: string; msg?: string }>;
}) {
  const { tenant: slug } = await params;
  const { instagram, msg } = await searchParams;
  const access = await getTenantAccess(slug);
  if (!access || !hasReadAccess(access.tenantUser, "website")) redirect("/app/login");

  const tenantClient = createTenantDb(slug);
  const { db, schema } = tenantClient;
  const [website, display, pages, permalink] = await Promise.all([
    getSettings(tenantClient, "website"),
    getSettings(tenantClient, "display"),
    db.select({ slug: schema.pages.slug, title: schema.pages.title }).from(schema.pages)
      .where(eq(schema.pages.status, "published")).orderBy(schema.pages.order, schema.pages.title),
    getTenantPermalink(tenantClient),
  ]);

  async function handleSavePermalink(structure: string) {
    "use server";
    return savePermalinkStructureAction(slug, structure);
  }

  return (
    <div className="space-y-6">
      {instagram === "connected" && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          ✓ Akun Instagram berhasil terhubung. Kembali ke editor section landing page untuk melihat feed otomatis.
        </div>
      )}
      {instagram === "error" && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Gagal menghubungkan Instagram{msg ? `: ${msg}` : "."} Coba lagi dari editor section.
        </div>
      )}

      <HomepageForm slug={slug} pages={pages} initial={(website.homepage_slug as string | undefined) ?? ""} />
      <DesignForm slug={slug}
        header={(display.header_design as HeaderDesignId | undefined) ?? "flex"}
        footer={(display.footer_design as FooterDesignId | undefined) ?? "dark"} />
      <SectionCard title="Alamat artikel"
        description="Bentuk alamat (URL) artikel. Berguna saat pindah dari WordPress. Halaman biasa tidak terpengaruh.">
        <PermalinkStructureForm current={permalink} onSave={handleSavePermalink}
          options={PERMALINK_STRUCTURES.map((id) => ({ id, label: PERMALINK_LABELS[id].label, example: PERMALINK_LABELS[id].example }))} />
      </SectionCard>
      <p className="text-sm text-muted-foreground">
        Warna dan font berlaku untuk website sekaligus dokumen, diatur di{" "}
        <a href={`/app/${slug}/settings/display`} className="underline">Pengaturan → Tampilan</a>.
      </p>
    </div>
  );
}
