"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import type { ReportFinance, ReportPlanRow } from "@jalajogja/db";
import { FinanceDetailEditor } from "@/components/reports/finance-detail-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichField } from "@/components/reports/rich-field";
import type { PageSettings } from "@/lib/page-settings";
import { Combobox } from "@/components/ui/combobox";
import { PROGRAMS } from "@/lib/activities";
import { FINANCE_ROWS, MAX_PLANS, type ReportField } from "@/lib/report-fields";
import { cleanFinance, financeAmounts } from "@/lib/report-finance";
import { saveReportAction } from "@/app/(dashboard)/app/[tenant]/laporan/actions";

const PLAN_COLUMNS: { key: keyof Omit<ReportPlanRow, "program">; label: string }[] = [
  { key: "plan", label: "Rencana Kegiatan" },
  { key: "target", label: "Target / Sasaran" },
  { key: "agenda", label: "Tanggal Agenda" },
  { key: "time", label: "Waktu Pelaksanaan" },
  { key: "indicator", label: "Indikator Keberhasilan" },
];

export function ReportSectionForm({ page, slug, reportId, editable, fields, auto, saved, plans: initialPlans, ledger }: {
  page: PageSettings; slug: string; reportId: string; editable: boolean; fields: ReportField[];
  auto: Record<string, string>; saved: Record<string, string>; plans?: ReportPlanRow[];
  ledger?: { detail: ReportFinance; months: string[] };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    () => Object.fromEntries(fields.map((f) => [f.key, saved[f.key] ?? auto[f.key] ?? ""])));
  const [plans, setPlans] = useState<ReportPlanRow[]>(initialPlans ?? []);
  const [finance, setFinance] = useState(ledger?.detail);
  const [pending, start] = useTransition();
  const [resets, setResets] = useState<Record<string, number>>({});
  const groups = [...new Set(fields.map((f) => f.group))];
  const sums = finance ? financeAmounts(values, cleanFinance(finance)) : null;

  function save() {
    start(async () => {
      const patch = Object.fromEntries(fields.map((f) => {
        const v = values[f.key] ?? "";
        return [f.key, v === (auto[f.key] ?? "") ? null : v];
      }));
      const res = await saveReportAction(slug, reportId, { fields: patch, plans: initialPlans ? plans : undefined, finance });
      if (!res.success) { toast.error(res.error); return; }
      toast.success("Tersimpan");
      router.refresh();
    });
  }

  const setPlan = (i: number, patch: Partial<ReportPlanRow>) => setPlans((all) => all.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  return (
    <div className="max-w-3xl space-y-6">
      <fieldset disabled={!editable || pending} className="min-w-0 space-y-6">
        {groups.map((g) => (
          <section key={g} className="space-y-3">
            <h2 className="font-semibold">{g}</h2>
            {fields.filter((f) => f.group === g).map((f) => {
              const value = values[f.key] ?? "";
              const change = (v: string) => setValues((all) => ({ ...all, [f.key]: v }));
              const isAuto = !!auto[f.key] && value === auto[f.key];
              const row = FINANCE_ROWS.find((r) => r.key === f.key);
              const computed = row && sums?.auto[row.side] ? sums.amounts[row.key]! : null;
              return (
                <div key={f.key} className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {f.label}
                    {computed !== null && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">dari rincian</span>}
                    {isAuto && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">otomatis</span>}
                    {editable && f.kind === "text" && auto[f.key] && !isAuto && (
                      <button type="button" className="text-xs font-normal text-muted-foreground underline"
                        onClick={() => { change(auto[f.key]!); setResets((all) => ({ ...all, [f.key]: (all[f.key] ?? 0) + 1 })); }}>
                        Kembalikan teks otomatis
                      </button>
                    )}
                  </span>
                  {f.kind === "text" ? (
                    <RichField key={resets[f.key] ?? 0} label={f.label} page={page} editable={editable} value={value} onChange={change} />
                  ) : f.kind === "money" ? (
                    <Input aria-label={f.label} inputMode="numeric" value={computed !== null ? computed.toLocaleString("id-ID") : value ? Number(value).toLocaleString("id-ID") : ""}
                      readOnly={computed !== null} className={computed !== null ? "bg-muted" : undefined}
                      onChange={(e) => change(e.target.value.replace(/\D/g, ""))} placeholder="0" />
                  ) : (
                    <Input aria-label={f.label} type={f.kind === "date" ? "date" : "text"} value={value} onChange={(e) => change(e.target.value)} />
                  )}
                  {f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>}
                </div>
              );
            })}
          </section>
        ))}

        {ledger && finance && (
          <FinanceDetailEditor value={finance} months={ledger.months} opening={Number(values["fin.saldoAwal"] ?? 0) || 0} onChange={setFinance} />
        )}

        {initialPlans && (
          <section className="space-y-3">
            <h2 className="font-semibold">Rencana Tindak Lanjut dan Program Tahun Berikutnya</h2>
            {plans.map((row, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <Combobox
                      value={String(row.program)}
                      onValueChange={(v) => setPlan(i, { program: Number(v) })}
                      options={PROGRAMS.map((p) => ({ value: String(p.id), label: `${p.roman}. ${p.name}` }))}
                      disabled={!editable}
                    />
                  </div>
                  <button type="button" aria-label="Hapus baris" onClick={() => setPlans((all) => all.filter((_, n) => n !== i))}
                    className="p-2 text-destructive"><Trash2 className="size-4" /></button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PLAN_COLUMNS.map((c) => (
                    <Input key={c.key} placeholder={c.label} aria-label={c.label} value={row[c.key]} maxLength={300}
                      onChange={(e) => setPlan(i, { [c.key]: e.target.value })} />
                  ))}
                </div>
              </div>
            ))}
            {plans.length < MAX_PLANS && (
              <Button type="button" variant="outline" onClick={() =>
                setPlans((all) => [...all, { program: 1, agenda: "", plan: "", target: "", time: "", indicator: "" }])}>
                Tambah rencana
              </Button>
            )}
          </section>
        )}
      </fieldset>

      {editable && (
        <div className="border-t border-border pt-4">
          <Button type="button" onClick={save} disabled={pending}>{pending ? "Menyimpan..." : "Simpan"}</Button>
          <p className="mt-2 text-xs text-muted-foreground">Kosongkan isian bertanda otomatis untuk kembali ke nilai aslinya.</p>
        </div>
      )}
    </div>
  );
}
