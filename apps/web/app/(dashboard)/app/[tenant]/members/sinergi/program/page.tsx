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
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Program Sinergi</h1>
          <p className="text-sm text-muted-foreground mt-1">Halaman pasar terarah: publik menemukan usaha anggota sesuai kebutuhannya.</p>
        </div>
        {canEdit(access.tenantUser, "anggota") && (
          <Link href={`/app/${slug}/members/sinergi/program/new`} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Program Baru
          </Link>
        )}
      </div>
      {programs.length === 0 ? (
        <p className="rounded-lg border border-border p-6 text-sm text-muted-foreground">Belum ada program.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {programs.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <Link href={`/app/${slug}/members/sinergi/program/${p.id}`} className="font-medium hover:underline">{p.title}</Link>
                <p className="text-xs text-muted-foreground">
                  {p.total} peserta tampil{p.pending > 0 ? ` · ${p.pending} menunggu persetujuan` : ""}
                </p>
              </div>
              {p.status === "published" && (
                <a href={`${baseUrl}/${p.slug}`} target="_blank" rel="noreferrer" className="text-xs underline">Buka halaman</a>
              )}
              <Badge variant={p.status === "published" ? "default" : "secondary"}>{STATUS[p.status]}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
