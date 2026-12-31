import { ListPage } from "@/components/dashboard/list-page";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, hasReadAccess } from "@/lib/permissions";
import { listPrograms } from "@/lib/sinergi-program.server";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { Badge } from "@/components/ui/badge";

const STATUS = { draft: "Draft", published: "Terbit", archived: "Arsip" } as const;

export default async function ProgramListPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);
  const [programs, baseUrl] = await Promise.all([listPrograms(access.tenant.id), resolveBaseUrl(slug)]);

  return (
    <ListPage title="Program Sinergi" description="Halaman pasar terarah: publik menemukan usaha anggota sesuai kebutuhannya."
      actions={<>{canEdit(access.tenantUser, "anggota") && (
          <Link href={`/app/${slug}/members/sinergi/program/new`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Program Baru
          </Link>
        )}</>}>
      <ResponsiveTable
        rows={programs} rowKey={(p) => p.id} href={(p) => `/app/${slug}/members/sinergi/program/${p.id}`} empty="Belum ada program."
        columns={[
          { key: "title", header: "Program", card: "title", className: "min-w-64", cell: (p) => <span className="font-medium">{p.title}</span> },
          { key: "people", header: "Peserta", cell: (p) => <span className="text-muted-foreground">{p.total} tampil{p.pending > 0 ? ` · ${p.pending} menunggu persetujuan` : ""}</span> },
          { key: "status", header: "Status", cell: (p) => <Badge variant={p.status === "published" ? "default" : "secondary"}>{STATUS[p.status]}</Badge> },
          { key: "actions", header: "", card: "actions", cell: (p) => p.status === "published" ? <a href={`${baseUrl}/${p.slug}`} target="_blank" rel="noreferrer" className="whitespace-nowrap text-xs underline">Buka halaman</a> : null },
        ]}
      />
    </ListPage>
  );
}
