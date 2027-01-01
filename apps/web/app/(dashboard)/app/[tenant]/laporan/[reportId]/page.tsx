import Link from "next/link";
import { ImageIcon, FileDown } from "lucide-react";
import { inArray } from "drizzle-orm";
import { createTenantDb } from "@jalajogja/db";
import { publicUrl } from "@/lib/minio";
import { pageSettings } from "@/lib/page-settings";
import { brandFonts, fontFaceCss, fontVars } from "@/lib/fonts";
import { memberChartsCss, memberChartsHtml } from "@/lib/member-stats";
import { safeHexColor } from "@/lib/letter-safety";
import { PROGRAMS } from "@/lib/activities";
import { getReport, reportPageAccess } from "@/lib/report-access.server";
import { formatDay, loadReportData } from "@/lib/report-data.server";
import { FIELDS, REPORT_TABS, rupiah, type ReportTab } from "@/lib/report-fields";
import { ReportSectionForm } from "@/components/reports/report-section-form";
import { CoverEditor } from "@/components/reports/cover-editor";
import { PAPERS } from "@/lib/document-style";
import { DeleteReportButton } from "@/components/reports/delete-report-button";
import { ReportSignatures } from "@/components/reports/report-signatures";
import { SendToPp } from "@/components/reports/send-to-pp";
import { submissionState } from "@/lib/report-submit.server";
import { getFinal, getReportSignatures, signerOptions, SIGN_ROLES } from "@/lib/report-sign.server";

export default async function LaporanDetailPage({ params, searchParams }: {
  params: Promise<{ tenant: string; reportId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tenant: slug, reportId } = await params;
  const { access, editable, deletable } = await reportPageAccess(slug);
  const report = await getReport(slug, reportId);
  const data = await loadReportData(slug, access.tenant, report);
  const [final, signatures, people] = await Promise.all([
    getFinal(slug, report.id), getReportSignatures(slug, report.id), signerOptions(slug, access.tenant, report),
  ]);
  const locked = signatures.some((s) => s.signedAt);   // sudah ditandatangani: isian dan sampul terkunci
  const open = editable && !locked;
  const submission = locked ? await submissionState(slug, access.tenant.id, report.id, report.year) : null;
  const stamp = (d: Date) => d.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" });
  const asked = (await searchParams).tab;
  const tab: ReportTab = REPORT_TABS.find((t) => t.id === asked)?.id ?? "kegiatan";
  const base = `/app/${slug}/laporan/${report.id}`;

  const coverIds = tab === "kegiatan" ? data.activities.map((a) => a.photoIds[0]).filter((v): v is string => !!v) : [];
  const { db, schema } = createTenantDb(slug);
  const media = coverIds.length
    ? await db.select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
        .from(schema.media).where(inArray(schema.media.id, coverIds))
    : [];
  // Tab Sampul: foto terpilih, sampul unggahan, dan foto bawaan (kegiatan pertama)
  const color = safeHexColor(typeof data.settings.display["primary_color"] === "string" ? data.settings.display["primary_color"] : "#166534");
  const coverIdsWanted = tab === "sampul"
    ? [data.cover?.photoId, data.cover?.customId, data.activities.flatMap((a) => a.photoIds)[0]] : [];
  const coverRows = coverIdsWanted.some(Boolean)
    ? await db.select({ id: schema.media.id, path: schema.media.path, variants: schema.media.variants })
        .from(schema.media).where(inArray(schema.media.id, coverIdsWanted.filter((x): x is string => !!x)))
    : [];
  const coverImage = (mediaId: string | null | undefined) => {
    const m = coverRows.find((x) => x.id === mediaId);
    const v = m?.variants as Record<string, string> | null | undefined;
    return m ? { id: m.id, url: publicUrl(slug, v?.large ?? v?.medium ?? m.path) } : null;
  };
  const covers = new Map(media.map((m) => [m.id, publicUrl(slug, (m.variants as Record<string, string> | null)?.thumbnail ?? m.path)]));

  const groups = [
    ...PROGRAMS.map((p) => ({ key: `p${p.id}`, title: `Program ${p.roman}: ${p.name}`,
      items: data.activities.filter((a) => a.kind === "kegiatan" && a.program === p.id) })),
    { key: "rapat", title: "Rapat dan Pertemuan", items: data.activities.filter((a) => a.kind === "rapat") },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/app/${slug}/laporan`} className="text-sm text-muted-foreground hover:underline">← Semua laporan</Link>
          <h1 className="mt-1 text-2xl font-bold">Laporan Tahunan {report.year}</h1>
          <p className="text-sm text-muted-foreground">{formatDay(report.periodStart)} – {formatDay(report.periodEnd)}</p>
        </div>
        <div className="flex items-center gap-4">
          {deletable && !locked && <DeleteReportButton slug={slug} id={report.id} />}
          <a href={`/api/reports/${report.id}/pdf?slug=${slug}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            <FileDown className="size-4" /> Lihat PDF
          </a>
        </div>
      </div>

      <ReportSignatures
        slug={slug}
        id={report.id}
        editable={editable}
        requestedAt={final ? stamp(final.finalizedAt) : null}
        signers={SIGN_ROLES.flatMap((role) => signatures.filter((x) => x.role === role).map((x) => ({
          role, name: x.name, position: x.position, signedAt: x.signedAt ? stamp(x.signedAt) : null,
          hasAccount: people.options.some((o) => o.memberId === x.memberId && o.hasAccount),
        })))}
        options={people.options.map((o) => ({ value: o.id, label: `${o.name} — ${o.position}` }))}
        defaults={{ ketua: people.ketua, sekretaris: people.sekretaris }}
      />

      {submission && (
        <SendToPp slug={slug} id={report.id} editable={editable} changed={submission.changed}
          sentAt={submission.sentAt ? stamp(submission.sentAt) : null} />
      )}

      {locked ? null : data.missing.length > 0 ? (
        <details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <summary className="cursor-pointer font-medium">{data.missing.length} hal belum lengkap</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data.missing.map((m) => (
              <li key={m.label}><Link href={`${base}?tab=${m.tab}`} className="hover:underline">{m.label}</Link></li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="rounded-lg border border-green-300 bg-green-50 p-3 text-sm font-medium text-green-900">Isian sudah lengkap.</p>
      )}

      <nav className="flex gap-1 overflow-x-auto border-b border-border">
        {REPORT_TABS.map((t) => (
          <Link key={t.id} href={`${base}?tab=${t.id}`} scroll={false}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === t.id ? "border-primary" : "border-transparent text-muted-foreground"}`}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "sampul" ? (
        <CoverEditor
          slug={slug}
          reportId={report.id}
          editable={open}
          fields={FIELDS.sampul}
          auto={Object.fromEntries(FIELDS.sampul.map((f) => [f.key, data.auto[f.key] ?? ""]))}
          saved={report.content.fields ?? {}}
          cover={data.cover}
          paper={PAPERS[pageSettings(data.settings.general, data.settings.display).paper]}
          fonts={pageSettings(data.settings.general, data.settings.display).fonts}
          color={color}
          logo={typeof data.settings.general["logo_url"] === "string" ? data.settings.general["logo_url"] : null}
          defaultPhoto={coverImage(data.activities.flatMap((a) => a.photoIds)[0])?.url ?? null}
          initialPhoto={coverImage(data.cover?.photoId)}
          initialCustom={coverImage(data.cover?.customId)}
        />
      ) : tab === "kegiatan" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Tiap Program Pokok minimal satu kegiatan.</p>
            {editable && (
              <Link href={`${base}/kegiatan/new`} className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-accent">
                Tambah Kegiatan / Rapat
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {PROGRAMS.map((p) => {
              const n = data.activities.filter((a) => a.kind === "kegiatan" && a.program === p.id).length;
              return (
                <a key={p.id} href={`#p${p.id}`} className={`rounded-lg border p-3 ${n ? "border-border" : "border-amber-400 bg-amber-50"}`}>
                  <p className="text-xs font-semibold text-muted-foreground">Program {p.roman}</p>
                  <p className="text-xl font-bold">{n || "Belum ada"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{p.name}</p>
                </a>
              );
            })}
          </div>
          {groups.map((g) => (
            <section key={g.key} id={g.key} className="space-y-2">
              <h2 className="font-semibold">{g.title}</h2>
              {g.items.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Belum ada.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {g.items.map((r) => (
                    <li key={r.id}>
                      <Link href={`${base}/kegiatan/${r.id}`} className="flex items-center gap-3 p-3 hover:bg-accent">
                        {covers.get(r.photoIds[0] ?? "") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={covers.get(r.photoIds[0]!)} alt="" className="h-12 w-16 shrink-0 rounded-md object-cover" />
                        ) : (
                          <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-dashed border-border">
                            <ImageIcon className="size-4 text-muted-foreground" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{r.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {formatDay(r.startDate)}{r.location ? ` · ${r.location}` : ""}
                            {r.participants !== null ? ` · ${r.participants} orang` : ""}{` · ${r.photoIds.length} foto`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      ) : (
        <>
          {tab === "administrasi" && data.finance.filled && (
            <p className="text-sm">
              Pemasukan <b>{rupiah(data.finance.income)}</b> · Pengeluaran <b>{rupiah(data.finance.expense)}</b> · Saldo akhir <b>{rupiah(data.finance.closing)}</b>
            </p>
          )}
          {tab === "profil" && (
            <section className="max-w-3xl rounded-lg border border-border bg-white p-4">
              <h2 className="mb-3 font-semibold text-black">Gambaran Anggota <span className="text-xs font-normal text-neutral-500">— ikut tercetak di PDF</span></h2>
              {/* Dibangun server dari data tenant; semua teks sudah di-escape di member-stats */}
              <style>{fontVars(brandFonts(data.settings.display)) + fontFaceCss([brandFonts(data.settings.display).body]) + memberChartsCss(color)}</style>
              <div dangerouslySetInnerHTML={{ __html: memberChartsHtml(data.stats) }} />
            </section>
          )}
          <ReportSectionForm
            key={tab}
            page={pageSettings(data.settings.general, data.settings.display)}
            slug={slug}
            reportId={report.id}
            editable={open}
            fields={FIELDS[tab]}
            auto={Object.fromEntries(FIELDS[tab].map((f) => [f.key, data.auto[f.key] ?? ""]))}
            saved={report.content.fields ?? {}}
            plans={tab === "rencana" ? data.plans : undefined}
            ledger={tab === "administrasi" ? data.ledger : undefined}
          />
        </>
      )}
    </div>
  );
}
