import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getPendingForUser } from "@/lib/member-change.server";
import { DecideButtons } from "./decide-buttons";

export const dynamic = "force-dynamic";

export default async function PersetujuanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/persetujuan`);

  const items = await getPendingForUser(session.user.id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Persetujuan Perubahan Data</h1>
        <p className="text-sm text-muted-foreground">Data Anda baru berubah setelah Anda setujui.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada yang menunggu persetujuan.</p>}
      {items.map((r) => (
        <section key={r.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <p className="text-sm">Diajukan oleh <strong>{r.by}</strong> ({r.org})</p>
          <dl className="divide-y divide-border text-sm">
            {r.items.map((c) => (
              <div key={c.label} className="grid grid-cols-3 gap-2 py-2">
                <dt className="text-muted-foreground">{c.label}</dt>
                <dd className="col-span-2"><span className="text-muted-foreground line-through">{c.from}</span> → <span className="font-medium">{c.to}</span></dd>
              </div>
            ))}
          </dl>
          <DecideButtons slug={slug} requestId={r.id} />
        </section>
      ))}
    </div>
  );
}
