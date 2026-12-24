import { redirect } from "next/navigation";
import { getTenantAccess } from "@/lib/tenant";
import { canEdit, hasReadAccess } from "@/lib/permissions";
import { getNeedSummary, listPosts } from "@/lib/need-board.server";
import { removeNeedPostAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function SinergiRingkasanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const access = await getTenantAccess(slug);
  if (!access) redirect("/app/login");
  if (!hasReadAccess(access.tenantUser, "anggota")) {
    return <p className="p-6 text-sm text-muted-foreground">Anda tidak punya akses ke data anggota.</p>;
  }
  const [summary, posts] = await Promise.all([getNeedSummary(access.tenant.id), listPosts(access.tenant.id, null)]);
  const canRemove = canEdit(access.tenantUser, "anggota");
  const sorted = [...posts].sort((a, b) => b.reports - a.reports);

  return (
    <div className="max-w-3xl space-y-8 p-6">
      <section className="space-y-3">
        <div>
          <h1 className="text-lg font-semibold">Ringkasan Sinergi</h1>
          <p className="text-sm text-muted-foreground">Yang paling banyak dicari anggota, dan berapa anggota di organisasi ini yang menyediakannya.</p>
        </div>
        {summary.length === 0 ? (
          <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Belum ada anggota yang mengisi kebutuhan.</p>
        ) : (
          <table className="w-full overflow-hidden rounded-lg border border-border text-sm">
            <thead className="bg-muted/40 text-left">
              <tr><th className="p-2 font-medium">Dicari</th><th className="p-2 text-right font-medium">Pencari</th><th className="p-2 text-right font-medium">Penyedia</th></tr>
            </thead>
            <tbody>
              {summary.map((r) => (
                <tr key={r.term} className="border-t border-border">
                  <td className="p-2">{r.term}{r.providers === 0 && <span className="ml-2 text-xs text-amber-700">belum ada penyedia</span>}</td>
                  <td className="p-2 text-right">{r.seekers}</td>
                  <td className="p-2 text-right">{r.providers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Kiriman papan yang tayang ({posts.length})</h2>
        {posts.length === 0 && <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Belum ada kiriman.</p>}
        {sorted.map((p) => (
          <div key={p.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{p.title}</p>
              <p className="text-xs text-muted-foreground">{p.ownerName} · {p.terms.join(", ")}</p>
              {p.body && <p className="whitespace-pre-line break-words text-muted-foreground">{p.body}</p>}
              {p.reports > 0 && <p className="text-xs font-medium text-destructive">Dilaporkan {p.reports} anggota</p>}
            </div>
            {canRemove && (
              <form action={removeNeedPostAction.bind(null, slug, p.id)}>
                <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">Turunkan</button>
              </form>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
