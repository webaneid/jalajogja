import Link from "next/link";
import { listApplications } from "@/lib/tenant-application.server";
import { STATUS_LABELS, STATUS_STYLE, TYPE_LABELS } from "@/lib/tenant-application";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const rows = await listApplications();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Pengajuan Organisasi</h1>
        <p className="text-sm text-muted-foreground">Yang menunggu tampil paling atas.</p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-background p-6 text-sm text-muted-foreground">Belum ada pengajuan.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-background">
          {rows.map(({ application: a, applicant, email }) => (
            <li key={a.id}>
              <Link href={`/platform/pengajuan/${a.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-muted/50">
                <span className="text-sm">
                  <span className="block font-medium">{a.name}</span>
                  <span className="text-muted-foreground">{TYPE_LABELS[a.type]} · {applicant} · {email} · {a.updatedAt.toLocaleDateString("id-ID")}</span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[a.status]}`}>{STATUS_LABELS[a.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
