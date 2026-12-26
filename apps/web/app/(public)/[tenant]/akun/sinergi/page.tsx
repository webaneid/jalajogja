import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { createTenantDb } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import { displayPhone, toWaDigits } from "@/lib/phone";
import { AREAS, getSinergi, isSinergiMember, type Area, type MatchCard } from "@/lib/sinergi.server";
import { getBoardTenant } from "@/lib/need-board-tenant.server";
import { countNew, isBoardMember, markSeen } from "@/lib/need-board.server";
import { SinergiBox } from "@/components/ekosistem/ecosystem-picker";
import { NeedsForm } from "./needs-form";
import { setHiddenRuleAction } from "./actions";

export const dynamic = "force-dynamic";

const AREA_LABEL: Record<Area, string> = {
  all: "Semua", district: "Satu kecamatan", regency: "Satu kabupaten", province: "Satu provinsi", angkatan: "Satu angkatan",
};
const LIMIT = 50;

export default async function SinergiPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ area?: string; sekitar?: string }>;
}) {
  const { tenant: slug } = await params;
  const { area: rawArea, sekitar } = await searchParams;
  const baseUrl = await resolveBaseUrl(slug);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`${baseUrl}/login?redirect=${baseUrl}/akun/sinergi`);

  const identity = await getAkunIdentity(session.user.id);
  if (identity?.type !== "member" || !identity.memberId || !(await isSinergiMember(identity.memberId))) {
    return (
      <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        Halaman Sinergi hanya untuk anggota.
      </p>
    );
  }

  const tenantClient = createTenantDb(slug);
  const [modules, labels] = await Promise.all([
    getEnabledEkosistemModules(tenantClient),
    getEkosistemModuleLabels(tenantClient),
  ]);
  const area = AREAS.includes(rawArea as Area) ? (rawArea as Area) : "all";
  const culinaryOnly = sekitar === "kuliner";
  const data = await getSinergi(identity.memberId, modules, area, culinaryOnly);
  // Papan per tenant; gagal di sini tidak boleh mematikan halaman Sinergi
  const boardTenant = await getBoardTenant(slug);
  const memberId = identity.memberId;
  let papanBaru: number | null = null;
  try {
    if (boardTenant && (await isBoardMember(boardTenant.id, memberId))) {
      papanBaru = (await countNew(boardTenant.id, memberId)).board;
    }
    if (boardTenant) after(() => markSeen(boardTenant.id, memberId, "match").catch((err) => console.error("[sinergi] markSeen", err)));
  } catch (err) {
    console.error("[sinergi] papan", err);
  }
  const href = (nextArea: Area, culinary: boolean) => {
    const query = new URLSearchParams({ ...(nextArea !== "all" && { area: nextArea }), ...(culinary && { sekitar: "kuliner" }) }).toString();
    return `${baseUrl}/akun/sinergi${query ? `?${query}` : ""}`;
  };
  const sourceLabel = (s: MatchCard["source"]) =>
    s === "pribadi" ? "Anggota" : resolveEkosistemModuleLabel(s, labels);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Sinergi</h1>
        <p className="text-sm text-muted-foreground">
          Temukan anggota yang mencari yang Anda sediakan, dan yang menyediakan yang Anda cari.
        </p>
      </div>

      <a href={`${baseUrl}/akun/sinergi/program`} className="btn btn-primary btn-md mr-2">
        Program Sinergi
      </a>

      {papanBaru !== null && (
        <a href={`${baseUrl}/akun/sinergi/papan`} className="btn btn-outline-primary btn-md">
          Papan Kebutuhan{papanBaru > 0 && ` (${papanBaru} baru)`}
        </a>
      )}

      <SinergiBox>
        <NeedsForm initial={data.myNeeds} />
      </SinergiBox>

      <div className="flex flex-wrap gap-2">
        {AREAS.map((a) => data.available[a] ? (
          <a key={a} href={href(a, culinaryOnly)}
            className={`btn btn-sm ${a === area ? "btn-outline-primary" : "btn-ghost"}`}>
            {AREA_LABEL[a]}
          </a>
        ) : null)}
      </div>
      {(!data.available.district || !data.available.angkatan) && (
        <p className="text-xs text-muted-foreground">
          Saringan daerah dan angkatan muncul setelah alamat dan tahun lulus diisi di{" "}
          <a className="underline" href={`${baseUrl}/akun/lengkapi`}>Edit Profil</a>.
        </p>
      )}

      <MatchList title="Mencari yang Anda sediakan" verb="Mencari" cards={data.wantMine} sourceLabel={sourceLabel}
        empty={data.allOffers.length === 0
          ? <>Belum ada yang Anda sediakan. Isi di data <a className="underline" href={`${baseUrl}/akun/usaha`}>usaha</a> atau <a className="underline" href={`${baseUrl}/akun/profesional`}>profesi</a>.</>
          : <>Belum ada yang mencari {data.allOffers.slice(0, 3).join(", ")} dalam saringan ini.</>} />

      <MatchList title="Menyediakan yang Anda cari" verb="Menyediakan" cards={data.haveMine} sourceLabel={sourceLabel}
        empty={data.allNeeds.length === 0
          ? <>Isi kebutuhan Anda di atas untuk melihat penyedianya.</>
          : <>Belum ada penyedia untuk {data.allNeeds.slice(0, 3).join(", ")} dalam saringan ini.</>} />

      {(data.suggestions.length > 0 || data.hiddenCount > 0) && (
        <section className="space-y-4">
          <h2 className="font-semibold">Saran untuk Anda</h2>
          {data.suggestions.map((s) => (
            <div key={s.key} className="space-y-2 rounded-xl border border-border bg-muted/30 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.reason} {s.total} penyedia ditemukan.</p>
                </div>
                <form action={setHiddenRuleAction.bind(null, s.key)}>
                  <button type="submit" className="btn btn-ghost btn-xs">Sembunyikan</button>
                </form>
              </div>
              {s.cards.map((c) => <Card key={c.key} card={c} verb="Menyediakan" sourceLabel={sourceLabel} />)}
            </div>
          ))}
          {data.hiddenCount > 0 && (
            <form action={setHiddenRuleAction.bind(null, null)}>
              <button type="submit" className="btn btn-ghost btn-xs">Tampilkan lagi {data.hiddenCount} saran tersembunyi</button>
            </form>
          )}
        </section>
      )}

      {modules.usaha && (
        <section className="space-y-3">
          <h2 className="font-semibold">Di sekitar Anda</h2>
          <div className="flex gap-2">
            <a href={href(area, false)} className={`btn btn-sm ${culinaryOnly ? "btn-ghost" : "btn-outline-primary"}`}>Semua usaha</a>
            <a href={href(area, true)} className={`btn btn-sm ${culinaryOnly ? "btn-outline-primary" : "btn-ghost"}`}>Kuliner &amp; kafe</a>
          </div>
          {data.nearby.length === 0 && (
            <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              {data.available.regency
                ? "Belum ada usaha anggota yang tercatat di daerah Anda."
                : <>Isi alamat di <a className="underline" href={`${baseUrl}/akun/lengkapi`}>Edit Profil</a> untuk melihat usaha di sekitar Anda.</>}
            </p>
          )}
          {data.nearby.map((c) => <Card key={c.key} card={c} verb="Bidang" sourceLabel={sourceLabel} />)}
        </section>
      )}
    </div>
  );
}

function MatchList({ title, verb, cards, empty, sourceLabel }: {
  title: string; verb: string; cards: MatchCard[]; empty: React.ReactNode;
  sourceLabel: (s: MatchCard["source"]) => string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">{title}{cards.length > 0 && <span className="ml-1 text-muted-foreground">({cards.length})</span>}</h2>
      {cards.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{empty}</p>}
      {cards.slice(0, LIMIT).map((c) => <Card key={c.key} card={c} verb={verb} sourceLabel={sourceLabel} />)}
      {cards.length > LIMIT && <p className="text-xs text-muted-foreground">Menampilkan {LIMIT} terdekat. Persempit dengan saringan.</p>}
    </section>
  );
}

function Card({ card: c, verb, sourceLabel }: { card: MatchCard; verb: string; sourceLabel: (s: MatchCard["source"]) => string }) {
  return (
        <article className="space-y-2 rounded-xl border border-border bg-background p-4">
          <div>
            <p className="font-medium">{c.title}</p>
            <p className="text-xs text-muted-foreground">
              {sourceLabel(c.source)}
              {c.title !== c.ownerName && ` · ${c.ownerName}`}
              {c.year && ` · Angkatan ${c.year}`}
            </p>
            {c.place && <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{c.place}</p>}
          </div>
          {c.terms.length > 0 && <p className="text-sm">
            {verb}: <span className="font-medium">{c.terms.join(", ")}</span>
            {c.fromFieldOnly && verb !== "Bidang" && <span className="text-xs text-muted-foreground"> (dari bidang/profesi)</span>}
          </p>}
          <div className="flex flex-wrap gap-2">
            {c.whatsapp && (
              <a className="btn btn-outline-primary btn-xs" target="_blank" rel="noopener noreferrer"
                href={`https://wa.me/${toWaDigits(c.whatsapp)}`}>
                <MessageCircle className="h-3 w-3" /> WhatsApp
              </a>
            )}
            {c.phone && <a className="btn btn-outline-dark btn-xs" href={`tel:${c.phone}`}><Phone className="h-3 w-3" /> {displayPhone(c.phone)}</a>}
            {c.email && <a className="btn btn-outline-dark btn-xs" href={`mailto:${c.email}`}><Mail className="h-3 w-3" /> Email</a>}
            {!c.whatsapp && !c.phone && !c.email && <span className="text-xs text-muted-foreground">Kontaknya belum dibuka untuk umum.</span>}
          </div>
        </article>
  );
}
