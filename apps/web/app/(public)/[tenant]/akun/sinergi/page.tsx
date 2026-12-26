import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createTenantDb } from "@jalajogja/db";
import { auth } from "@/lib/auth";
import { getAkunIdentity } from "@/lib/akun-identity";
import { resolveBaseUrl } from "@/lib/resolve-base-url";
import { getEnabledEkosistemModules, getEkosistemModuleLabels } from "@/lib/ekosistem-modules.server";
import { resolveEkosistemModuleLabel } from "@/lib/ekosistem-modules";
import {
  AREAS, getSinergi, getViewableMemberIds, isSinergiMember,
  type Area, type CircleArea, type CircleGroup, type MatchCard,
} from "@/lib/sinergi.server";
import { getBoardTenant } from "@/lib/need-board-tenant.server";
import { countNew, isBoardMember, markSeen } from "@/lib/need-board.server";
import { Card } from "./match-card";
import { FilterSelect } from "./filter-select";
import { setHiddenRuleAction } from "./actions";

export const dynamic = "force-dynamic";

const AREA_LABEL: Record<Area, string> = {
  all: "Semua", district: "Satu kecamatan", regency: "Satu kabupaten", province: "Satu provinsi", angkatan: "Satu angkatan",
};
const PER_PAGE = 10;
const CIRCLE_AREA_LABEL: Record<CircleArea, string> = { provinsi: "Provinsi", kabupaten: "Kabupaten", kecamatan: "Kecamatan" };
const GROUP_LABEL: Record<CircleGroup, string> = { sektor: "Satu sektor", bidang: "Satu bidang", marhalah: "Satu marhalah" };
type Query = { punya?: string; area?: string; circle?: string; satu?: string; acuan?: string; h1?: string; h2?: string; h3?: string };

export default async function SinergiPage({ params, searchParams }: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<Query>;
}) {
  const { tenant: slug } = await params;
  const sp = await searchParams;
  const { area: rawArea } = sp;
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
  const data = await getSinergi(identity.memberId, modules, area,
    { area: sp.circle, group: sp.satu, ref: sp.acuan }, sp.punya ?? "");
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
  // Semua saringan dan halaman disimpan di alamat; mengganti saringan mengulang halaman terkait dari awal
  const href = (patch: Query, anchor = "") => {
    const next: Query = { ...sp, ...patch };
    const query = new URLSearchParams(Object.entries(next).filter(([k, v]) => v && !(k === "area" && v === "all")
      && !(k.startsWith("h") && v === "1")) as [string, string][]).toString();
    return `${baseUrl}/akun/sinergi${query ? `?${query}` : ""}${anchor}`;
  };
  const viewable = boardTenant ? await getViewableMemberIds(boardTenant.id) : new Set<string>();
  const detailHref = (c: MatchCard) =>
    c.source !== "pribadi" && modules[c.source] && viewable.has(c.memberId) ? `${baseUrl}/${c.source}/${c.id}` : undefined;
  /** Potong 10 per halaman + tombol pindah halaman. */
  const paged = (cards: MatchCard[], key: "h1" | "h2" | "h3", anchor: string) => {
    const pages = Math.max(1, Math.ceil(cards.length / PER_PAGE));
    const page = Math.min(pages, Math.max(1, Math.floor(Number(sp[key])) || 1));
    return {
      items: cards.slice((page - 1) * PER_PAGE, page * PER_PAGE),
      pager: pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Halaman">
          {page > 1 ? <a className="btn btn-outline-dark btn-xs" href={href({ [key]: String(page - 1) }, anchor)}>Sebelumnya</a> : null}
          <span className="text-xs text-muted-foreground">{page} dari {pages}</span>
          {page < pages ? <a className="btn btn-outline-dark btn-xs" href={href({ [key]: String(page + 1) }, anchor)}>Berikutnya</a> : null}
        </nav>
      ),
    };
  };
  const sourceLabel = (s: MatchCard["source"]) =>
    s === "pribadi" ? "Anggota" : resolveEkosistemModuleLabel(s, labels);
  const entries = data.myEntries.map((e) => ({ ...e, key: `${e.source}-${e.id}` }));
  // Satu-satunya entri langsung terpilih, supaya tombol Ubah tersedia
  const chosen = entries.length === 1 ? entries[0] : entries.find((e) => e.key === sp.punya);
  const toFirstPage = { h1: "1", h2: "1", h3: "1" };
  const entryOptions = [
    ...(entries.length > 1 ? [{ value: "semua", label: "Semua usaha, profesi, dan pesantren saya", href: href({ punya: undefined, ...toFirstPage }) }] : []),
    ...entries.map((e) => ({ value: e.key, label: `${e.title} · ${sourceLabel(e.source)}`, href: href({ punya: e.key, ...toFirstPage }) })),
  ];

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

      {entries.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <FilterSelect value={chosen?.key ?? "semua"} options={entryOptions} searchPlaceholder="Cari usaha, profesi, pesantren…" />
          </div>
          {chosen && (
            <a className="btn btn-outline-primary btn-sm shrink-0" href={`${baseUrl}/akun/${chosen.source}?edit=${chosen.id}`}>Ubah</a>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {AREAS.map((a) => data.available[a] ? (
          <a key={a} href={href({ area: a, h1: "1", h2: "1" })}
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

      <MatchList id="mencari" title="Mencari yang Anda sediakan" verb="Mencari" total={data.wantMine.length}
        {...paged(data.wantMine, "h1", "#mencari")} sourceLabel={sourceLabel} detailHref={detailHref}
        empty={data.allOffers.length === 0
          ? <>Belum ada yang Anda sediakan. Isi di data <a className="underline" href={`${baseUrl}/akun/usaha`}>usaha</a> atau <a className="underline" href={`${baseUrl}/akun/profesional`}>profesi</a>.</>
          : <>Belum ada yang mencari {data.allOffers.slice(0, 3).join(", ")} dalam saringan ini.</>} />

      <MatchList id="menyediakan" title="Menyediakan yang Anda cari" verb="Menyediakan" total={data.haveMine.length}
        {...paged(data.haveMine, "h2", "#menyediakan")} sourceLabel={sourceLabel} detailHref={detailHref}
        empty={data.allNeeds.length === 0
          ? <>Isi &ldquo;yang Anda cari&rdquo; di data <a className="underline" href={`${baseUrl}/akun/usaha`}>usaha</a> atau <a className="underline" href={`${baseUrl}/akun/profesional`}>profesi</a> untuk melihat penyedianya.</>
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
              {s.cards.map((c) => <Card key={c.key} card={c} verb="Menyediakan" sourceLabel={sourceLabel} detailHref={detailHref(c)} />)}
            </div>
          ))}
          {data.hiddenCount > 0 && (
            <form action={setHiddenRuleAction.bind(null, null)}>
              <button type="submit" className="btn btn-ghost btn-xs">Tampilkan lagi {data.hiddenCount} saran tersembunyi</button>
            </form>
          )}
        </section>
      )}

      {modules.usaha && (() => {
        const c = data.circle;
        const { items, pager } = paged(c.cards, "h3", "#circle");
        const circleHref = (patch: Query) => href({ ...patch, h3: "1" }, "#circle");
        const refOptions = [
          { value: "semua", label: "Semua usaha & profesi saya", href: circleHref({ acuan: "semua" }) },
          ...c.refs.map((e) => ({ value: `${e.source}-${e.id}`, label: `${e.title} · ${sourceLabel(e.source)}`, href: circleHref({ acuan: `${e.source}-${e.id}` }) })),
        ];
        return (
          <section id="circle" className="scroll-mt-20 space-y-3">
            <h2 className="font-semibold">Circle Anda{c.cards.length > 0 && <span className="ml-1 text-muted-foreground">({c.cards.length})</span>}</h2>
            {c.area ? (
              <FilterSelect value={c.area} searchPlaceholder="Circle Area…"
                options={c.areas.map((a) => ({ value: a, label: `Circle Area: ${CIRCLE_AREA_LABEL[a]}`, href: circleHref({ circle: a }) }))} />
            ) : (
              <p className="text-xs text-muted-foreground">
                Isi <a className="underline" href={`${baseUrl}/akun/lengkapi`}>alamat Anda</a> untuk melihat circle daerah.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {c.groups.map((g) => (
                <a key={g} href={circleHref({ satu: g === c.group ? undefined : g })} aria-pressed={g === c.group}
                  className={`btn btn-sm ${g === c.group ? "btn-outline-primary" : "btn-ghost"}`}>{GROUP_LABEL[g]}</a>
              ))}
            </div>
            {(c.group === "sektor" || c.group === "bidang") && c.refs.length > 1 && (
              <FilterSelect value={c.ref || "semua"} options={refOptions} searchPlaceholder="Acuan usaha atau profesi…" />
            )}
            {c.group === "marhalah" && <p className="text-xs text-muted-foreground">Satu marhalah menampilkan semua daerah.</p>}
            {items.length === 0 && (
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Belum ada anggota dalam circle ini.</p>
            )}
            {items.map((x) => <Card key={x.key} card={x} verb="Bidang" sourceLabel={sourceLabel} detailHref={detailHref(x)} />)}
            {pager}
          </section>
        );
      })()}
    </div>
  );
}

function MatchList({ id, title, verb, total, items, pager, empty, sourceLabel, detailHref }: {
  id: string; title: string; verb: string; total: number; items: MatchCard[]; pager: React.ReactNode; empty: React.ReactNode;
  sourceLabel: (s: MatchCard["source"]) => string; detailHref: (c: MatchCard) => string | undefined;
}) {
  return (
    <section id={id} className="scroll-mt-20 space-y-3">
      <h2 className="font-semibold">{title}{total > 0 && <span className="ml-1 text-muted-foreground">({total})</span>}</h2>
      {total === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{empty}</p>}
      {items.map((c) => <Card key={c.key} card={c} verb={verb} sourceLabel={sourceLabel} detailHref={detailHref(c)} />)}
      {pager}
    </section>
  );
}
