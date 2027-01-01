import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, refIkpmCabang, tenants } from "@jalajogja/db";
import { getPlatformSession } from "@/lib/platform-auth";
import { getApplicant, getApplication } from "@/lib/tenant-application.server";
import { STATUS_LABELS, STATUS_STYLE, TYPE_LABELS } from "@/lib/tenant-application";
import { DecisionForm } from "./decision-form";

export const dynamic = "force-dynamic";

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [session, app] = await Promise.all([getPlatformSession(), getApplication((await params).id)]);
  if (!app) notFound();
  const canDecide = !!session && session.role !== "staff";
  const applicant = await getApplicant(app.userId);
  const [cabang] = app.refCabangId
    ? await db.select({ nama: refIkpmCabang.nama }).from(refIkpmCabang).where(eq(refIkpmCabang.id, app.refCabangId)).limit(1)
    : [];
  const [tenant] = app.tenantId
    ? await db.select({ slug: tenants.slug }).from(tenants).where(eq(tenants.id, app.tenantId)).limit(1)
    : [];

  const rows: [string, string | null | undefined][] = [
    ["Jenis", TYPE_LABELS[app.type]],
    ["PC IKPM", cabang?.nama],
    ["Marhalah", app.marhalahYear ? `${app.marhalahYear}${app.marhalahPeriod ? ` ${app.marhalahPeriod}` : ""}` : null],
    ["Alamat web", `/${app.slug}`],
    ["Pemohon", applicant.name],
    ["Email", applicant.email],
    ["Status akun", `${applicant.isMember ? "Anggota" : "Akun publik (dijadikan anggota saat disetujui)"}${applicant.conflict ? " — data bentrok dengan anggota lain" : ""}`],
    ["Jabatan", app.position],
    ["Stambuk", app.stambuk],
    ["Domain sendiri", app.domain ?? "Belum punya"],
    ["Catatan pemohon", app.note],
    ["Catatan keputusan", app.reviewNote],
    ["Diputuskan oleh", app.reviewedBy],
  ];

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/platform/pengajuan" className="text-sm underline">Kembali</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{app.name}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[app.status]}`}>{STATUS_LABELS[app.status]}</span>
      </div>
      <dl className="divide-y divide-border rounded-xl border border-border bg-background">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="grid gap-1 p-3 text-sm sm:grid-cols-3">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-line sm:col-span-2">{v}</dd>
          </div>
        ))}
        <div className="grid gap-1 p-3 text-sm sm:grid-cols-3">
          <dt className="text-muted-foreground">Dokumen</dt>
          <dd className="sm:col-span-2">
            {!app.fileKey ? "Tidak dilampirkan" : canDecide
              ? <a className="underline" target="_blank" rel="noopener" href={`/api/platform/pengajuan/${app.id}/dokumen`}>Buka {app.fileName}</a>
              : "Hanya owner/admin platform"}
          </dd>
        </div>
      </dl>
      {tenant && <Link href={`/platform/tenants/${tenant.slug}`} className="text-sm underline">Lihat tenant</Link>}
      {app.status === "menunggu" && canDecide && <DecisionForm id={app.id} />}
    </div>
  );
}
