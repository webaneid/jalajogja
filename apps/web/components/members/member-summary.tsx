// Rangkuman isian anggota di Dashboard Anggota (admin). Angka saja — tanpa nama atau kontak.
import { BarList } from "@/components/statistik/statistik-sections";
import { BUSINESS_REVENUE_ENUM } from "@/lib/business-form-options";
import { resolveEkosistemModuleLabel, type EkosistemModulesConfig, type EkosistemModuleLabels } from "@/lib/ekosistem-modules";
import {
  resolveBusinessFieldLabel, resolveCategoryLabel, resolveFieldLabel, resolveSectorLabel, type TaxonomyOverrides,
} from "@/lib/taxonomy-overrides";
import type { MemberStatisticsData } from "@/lib/member-statistics.server";
import type { getMemberSummary, Tally } from "@/lib/member-summary.server";

const EMPTY = "Belum diisi";
const GENDER: Record<string, string> = { male: "Laki-laki", female: "Perempuan" };
const DOMICILE: Record<string, string> = { permanent: "Domisili Tetap", temporary: "Sementara / Perantau" };
const WALI: Record<string, string> = {
  gontor: "Wali Santri PM Gontor", alumni: "Wali Santri PM Alumni Gontor", lain: "Wali Santri Pesantren Lain", bukan: "Bukan Wali Santri",
};

/** Label ganda (nama hasil override) dan nilai kosong digabung; "Belum diisi" selalu paling bawah. */
function toItems(rows: Tally[], label: (value: string) => string = (v) => v) {
  const map = new Map<string, number>();
  for (const r of rows) {
    const key = r.label ? label(r.label) : EMPTY;
    map.set(key, (map.get(key) ?? 0) + Number(r.total));
  }
  return [...map.entries()]
    .map(([key, value]) => ({ label: key, value }))
    .sort((a, b) => Number(a.label === EMPTY) - Number(b.label === EMPTY) || b.value - a.value);
}

/** Lengkapi dengan "Belum diisi" bila kueri sumber hanya menghitung yang terisi. */
function withEmpty(rows: Tally[], all: number): Tally[] {
  const filled = rows.reduce((sum, r) => sum + Number(r.total), 0);
  return all > filled ? [...rows, { label: null, total: all - filled }] : rows;
}

function Card({ title, rows, total, label, note }: {
  title: string; rows: Tally[]; total: number; label?: (value: string) => string; note?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      <div className="mt-3 max-h-72 overflow-y-auto pr-1">
        <BarList items={toItems(rows, label)} total={total} />
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold">{title}</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

export function MemberSummary({ stats, extra, modules, labels, taxonomy }: {
  stats:    MemberStatisticsData;
  extra:    Awaited<ReturnType<typeof getMemberSummary>>;
  modules:  EkosistemModulesConfig;
  labels:   EkosistemModuleLabels;
  taxonomy: TaxonomyOverrides;
}) {
  const people = stats.totalAnggota;
  const businesses = stats.totalUsaha;
  const sector = resolveFieldLabel("sector", taxonomy);
  const field = resolveFieldLabel("businessFields", taxonomy);
  const revenueRows = [...extra.revenue].sort((a, b) =>
    BUSINESS_REVENUE_ENUM.indexOf(a.label as never) - BUSINESS_REVENUE_ENUM.indexOf(b.label as never));

  return (
    <div className="space-y-8">
      <Group title="Wilayah dan Domisili">
        <Card title="Provinsi" rows={extra.provinces} total={people} />
        <Card title="Kabupaten / Kota" rows={extra.regencies} total={people} />
        <Card title="Status Domisili" total={people} label={(v) => DOMICILE[v] ?? v}
          rows={withEmpty(stats.domisiliRows.map((r) => ({ label: r.status, total: Number(r.total) })), people)} />
      </Group>

      <Group title="Keanggotaan dan Profil">
        <Card title="IKPM Cabang" rows={extra.cabang} total={people} />
        <Card title="Profesi Anggota" rows={extra.professions} total={people} />
        <Card title="Kelompok Profesi" total={people}
          rows={withEmpty(stats.profesiRows.map((r) => ({ label: r.category, total: Number(r.total) })), people)} />
        <Card title="Gender" total={people} label={(v) => GENDER[v] ?? v}
          rows={stats.genderRows.map((r) => ({ label: r.gender, total: Number(r.total) }))} />
        <Card title="Wali Santri" total={people} label={(v) => WALI[v] ?? v}
          rows={withEmpty(stats.waliSantriRows.map((r) => ({ label: r.wali, total: Number(r.total) })), people)} />
      </Group>

      {modules.usaha && (
        <Group title={`${resolveEkosistemModuleLabel("usaha", labels)} (${businesses.toLocaleString("id-ID")})`}>
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-semibold">Omzet per Tahun</h3>
            <p className="text-xs text-muted-foreground">Internal pengurus, tidak tampil di halaman publik.</p>
            <div className="mt-3"><BarList items={toItems(revenueRows)} total={businesses} /></div>
          </div>
          <Card title={sector} total={businesses} label={(v) => resolveSectorLabel(v, taxonomy)}
            rows={withEmpty(stats.sektorRows.map((r) => ({ label: r.sector, total: Number(r.total) })), businesses)} />
          <Card title={field} total={businesses} rows={extra.fields} note="Satu usaha bisa punya lebih dari satu."
            label={(v) => resolveBusinessFieldLabel(v, taxonomy)} />
          <Card title={resolveFieldLabel("category", taxonomy)} total={businesses} label={(v) => resolveCategoryLabel(v, taxonomy)}
            rows={withEmpty(stats.kategoriUsahaRows.map((r) => ({ label: r.category, total: Number(r.total) })), businesses)} />
          <Card title="Legalitas" total={businesses}
            rows={withEmpty(stats.legalitasRows.map((r) => ({ label: r.legality, total: Number(r.total) })), businesses)} />
          <Card title="Jumlah Karyawan" total={businesses}
            rows={withEmpty(stats.karyawanRows.map((r) => ({ label: r.employees, total: Number(r.total) })), businesses)} />
        </Group>
      )}

      {modules.pesantren && (
        <Group title={`${resolveEkosistemModuleLabel("pesantren", labels)} (${stats.totalPesantren.toLocaleString("id-ID")})`}>
          <Card title="Jumlah Santri dan Pengajar" total={0} rows={[
            { label: "Santri putra", total: Number(stats.sumSantri.putra) },
            { label: "Santri putri", total: Number(stats.sumSantri.putri) },
            { label: "Asatidz", total: Number(stats.sumSantri.asatidz) },
            { label: "Asatidzah", total: Number(stats.sumSantri.asatidzah) },
          ]} />
          <Card title="Kurikulum" total={stats.totalPesantren}
            rows={withEmpty(stats.kurikulumRows.map((r) => ({ label: r.kurikulum, total: Number(r.total) })), stats.totalPesantren)} />
          <Card title="Model Pendidikan" total={stats.totalPesantren}
            rows={withEmpty(stats.modelPendidikanRows.map((r) => ({ label: r.model, total: Number(r.total) })), stats.totalPesantren)} />
        </Group>
      )}

      {modules.profesional && (
        <Group title={`${resolveEkosistemModuleLabel("profesional", labels)} (${stats.totalProfesional.toLocaleString("id-ID")})`}>
          <Card title="Kategori" total={stats.totalProfesional}
            rows={stats.kategoriProfesionalRows.map((r) => ({ label: r.category, total: Number(r.total) }))} />
          <Card title="Jenis Profesi (10 teratas)" total={stats.totalProfesional} note="Hanya yang membuka layanan."
            rows={stats.jenisProfesionalRows.map((r) => ({ label: r.type, total: Number(r.total) }))} />
        </Group>
      )}
    </div>
  );
}
