import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { db, members, refIkpmCabang } from "@jalajogja/db";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { ListPage } from "@/components/dashboard/list-page";
import { AddCabangForm, CabangToggle } from "@/components/members/cabang-manager";
import { getTenantAccess } from "@/lib/tenant";
import { canManageMembership, hasReadAccess } from "@/lib/permissions";

export default async function PcIkpmPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (access.tenant.tenantType !== "pusat" || !hasReadAccess(access.tenantUser, "anggota")) redirect(`/app/${slug}/dashboard`);
  const manage = canManageMembership(access.tenantUser);

  const rows = await db.select({
    id: refIkpmCabang.id, nama: refIkpmCabang.nama, kode: refIkpmCabang.kode, kota: refIkpmCabang.kota,
    provinsi: refIkpmCabang.provinsi, active: refIkpmCabang.isActive, members: sql<number>`count(${members.id})::int`,
  }).from(refIkpmCabang)
    .leftJoin(members, eq(members.primaryCabangRefId, refIkpmCabang.id))
    .groupBy(refIkpmCabang.id)
    .orderBy(asc(refIkpmCabang.nama));

  return (
    <ListPage title="PC IKPM" description={`${rows.filter((r) => r.active).length} PC IKPM aktif. Daftar ini dipakai saat anggota memilih cabangnya.`}>
      {manage && <AddCabangForm slug={slug} />}
      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/pc-ikpm/${r.id}`} empty="Belum ada PC IKPM."
        columns={[
          { key: "nama", header: "Nama", card: "title", cell: (r) => <span className="font-medium">{r.nama}</span> },
          { key: "kode", header: "Kode", cell: (r) => <span className="font-mono text-xs text-muted-foreground">{r.kode ?? "—"}</span> },
          { key: "lokasi", header: "Lokasi", cell: (r) => [r.kota, r.provinsi].filter(Boolean).join(", ") || "—" },
          { key: "members", header: "Anggota", cell: (r) => r.members
            ? <Link href={`/app/${slug}/members?pc=${r.id}`} className="text-primary hover:underline">{r.members}</Link> : "0" },
          { key: "status", header: "Status", cell: (r) => (
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.active ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>
              {r.active ? "Aktif" : "Nonaktif"}
            </span>
          ) },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex items-center justify-end gap-3">
              <Link href={`/app/${slug}/pc-ikpm/${r.id}`} className="whitespace-nowrap text-xs font-medium text-primary hover:underline">Statistik</Link>
              {manage && <CabangToggle slug={slug} id={r.id} active={r.active} members={r.members} />}
            </div>
          ) },
        ]}
      />
    </ListPage>
  );
}
