import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createTenantDb } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { getBoardTenant } from "@/lib/need-board-tenant.server";
import { getOfferedTerms, isBoardMember, markSeen } from "@/lib/need-board.server";
import { getTenantNeeds, type MatchCard } from "@/lib/sinergi.server";
import { Card } from "../match-card";

export const dynamic = "force-dynamic";

export default async function PapanPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant: slug } = await params;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/sinergi/papan`);

  const identity = await getAkunIdentity(session.user.id);
  const tenant = await getBoardTenant(slug);
  const memberId = identity?.type === "member" ? identity.memberId : null;
  if (!tenant || !memberId || !(await isBoardMember(tenant.id, memberId))) {
    return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Papan kebutuhan hanya untuk anggota organisasi ini.</p>;
  }

  const tenantClient = createTenantDb(slug);
  const [modules, labels] = await Promise.all([getEnabledEkosistemModules(tenantClient), getEkosistemModuleLabels(tenantClient)]);
  const [needs, offers] = await Promise.all([getTenantNeeds(tenant.id, memberId, modules), getOfferedTerms(memberId)]);
  after(() => markSeen(tenant.id, memberId, "board").catch((err) => console.error("[papan] markSeen", err)));
  const sourceLabel = (s: MatchCard["source"]) => (s === "pribadi" ? "Anggota" : resolveEkosistemModuleLabel(s, labels));
  const matches = (c: MatchCard) => c.terms.some((t) => offers.has(t.toLowerCase()));
  // Yang bisa saya penuhi di urutan teratas
  const sorted = [...needs].sort((a, b) => Number(!b.mine && matches(b)) - Number(!a.mine && matches(a)));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Papan Kebutuhan</h1>
        <p className="text-sm text-muted-foreground">
          Yang sedang dicari usaha, profesi, dan pesantren milik anggota. Isinya mengikuti data masing-masing.{" "}
          <a className="underline" href={`${baseUrl}/akun/sinergi`}>Kembali ke Sinergi</a>
        </p>
      </div>

      <a className="btn btn-primary btn-md" href={`${baseUrl}/akun/sinergi`}>Tambah kebutuhan saya</a>

      {sorted.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Belum ada yang mengisi kebutuhan.</p>}
      {sorted.map((c) => (
        <div key={c.key} className="space-y-1">
          {!c.mine && matches(c) && <p className="text-xs font-medium text-primary">Cocok dengan yang Anda sediakan</p>}
          <Card card={c} verb="Mencari" sourceLabel={sourceLabel} mine={c.mine} />
        </div>
      ))}
    </div>
  );
}
