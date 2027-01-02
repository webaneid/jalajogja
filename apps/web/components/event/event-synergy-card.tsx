"use client";

// Kartu "Sinergi & Laporan" di formulir Event (docs/rencana-event-sinergi.md).
import { Combobox } from "@/components/ui/combobox";
import { PROGRAMS } from "@/lib/activities";
import type { EventSynergy, EventSynergyOptions } from "@/lib/event-synergy";

const input = "w-full mt-0.5 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

export function EventSynergyCard({ value, onChange, options, capacity }: {
  value: EventSynergy; onChange: (v: EventSynergy) => void; options: EventSynergyOptions; capacity: string;
}) {
  if (!options.canShare && !options.canReport && !options.programs.length && !value.workProgramId) return null;
  const { share, report } = value;
  const setShare = (p: Partial<EventSynergy["share"]>) => onChange({ ...value, share: { ...share, ...p } });
  const setReport = (p: Partial<EventSynergy["report"]>) => onChange({ ...value, report: { ...report, ...p } });
  const label = (id: string) => options.orgs.find((o) => o.value === id)?.label ?? id;

  return (
    <div className="space-y-4 rounded-lg border border-border p-4">
      <p className="text-sm font-semibold">Sinergi & Laporan</p>

      {options.canShare && (
        <div className="space-y-2">
          <p className="text-sm">Kabarkan event ini ke organisasi lain</p>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={share.all} onChange={(e) => setShare({ all: e.target.checked })} className="rounded border-input" />
            Semua organisasi
          </label>
          {!share.all && (
            <>
              <Combobox options={options.orgs.filter((o) => !share.orgIds.includes(o.value))} value=""
                onValueChange={(v) => v && setShare({ orgIds: [...share.orgIds, v] })}
                placeholder="Pilih organisasi… (mis. IKPM Pusat)" searchPlaceholder="Cari organisasi…" className="w-full" />
              {share.orgIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {share.orgIds.map((id) => (
                    <button key={id} type="button" onClick={() => setShare({ orgIds: share.orgIds.filter((x) => x !== id) })}
                      className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">{label(id)} ✕</button>
                  ))}
                </div>
              )}
            </>
          )}
          <p className="text-xs text-muted-foreground">Muncul di lonceng dashboard pengurus mereka setelah event dipublikasikan.</p>
        </div>
      )}

      {(options.programs.length > 0 || value.workProgramId) && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="text-sm">Program Kerja (bila acara ini pelaksanaan program)</p>
          {value.workProgramId && !options.programs.some((p) => p.value === value.workProgramId) ? (
            <p className="text-sm text-muted-foreground">Tertaut ke program kerja yang tidak Anda kelola.</p>
          ) : (
            <Combobox options={options.programs} value={value.workProgramId} clearable
              onValueChange={(v) => onChange({ ...value, workProgramId: v })}
              placeholder="Bukan dari program kerja" searchPlaceholder="Cari program…" className="w-full" />
          )}
          {value.workProgramId && (
            <p className="text-xs text-muted-foreground">Masuk Laporan Tahunan lewat pelaksanaan di Program Kerja.</p>
          )}
        </div>
      )}

      {options.canReport && !value.workProgramId && (
        <div className="space-y-3 border-t border-border pt-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={report.include} onChange={(e) => setReport({ include: e.target.checked })} className="rounded border-input" />
            Masukkan ke Laporan Tahunan
          </label>
          {report.include && (
            <>
              <div>
                <label className="text-xs text-muted-foreground">Program Pokok (Renstra) <span className="text-destructive">*</span></label>
                <Combobox options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))}
                  value={report.program ? String(report.program) : ""} onValueChange={(v) => setReport({ program: v ? Number(v) : null })}
                  placeholder="Pilih program…" searchPlaceholder="Cari program…" className="mt-0.5 w-full" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Sasaran / target peserta</label>
                <input value={report.audience} maxLength={300} onChange={(e) => setReport({ audience: e.target.value })} className={input}
                  placeholder={capacity ? `Kosong = Target ${capacity} peserta (dari Kapasitas)` : "Mis. alumni se-DIY, minimal 100 orang"} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Capaian</label>
                {value.resultLocked ? (
                  <p className="text-sm text-muted-foreground">Sudah diisi di Laporan Tahunan.</p>
                ) : (
                  <textarea rows={3} value={report.result} maxLength={3000} onChange={(e) => setReport({ result: e.target.value })}
                    className={`${input} resize-y`} placeholder="Diisi manual, boleh menyusul setelah acara" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Nama, tanggal, dan tempat mengikuti event. Cerita dan foto diisi di Laporan Tahunan setelah acara.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
