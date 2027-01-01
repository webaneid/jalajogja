import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getTenantAccess } from "@/lib/tenant";
import { canManageUsers } from "@/lib/permissions";
import { WebsiteSettingsTabs } from "@/components/website/settings/settings-tabs";

export default async function WebsiteSettingsLayout({ params, children }: { params: Promise<{ tenant: string }>; children: React.ReactNode }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pengaturan Website</h1>
          <p className="text-sm text-muted-foreground">Semua yang mengatur website publik ada di sini.</p>
        </div>
        <Link href={`/${slug}`} target="_blank" className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
          <ExternalLink className="h-4 w-4" /> Lihat website
        </Link>
      </div>
      <WebsiteSettingsTabs slug={slug} owner={canManageUsers(access.tenantUser)} />
      {children}
    </div>
  );
}
