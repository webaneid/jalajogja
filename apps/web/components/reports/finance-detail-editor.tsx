// Rincian kategori + rekap bulanan untuk lampiran keuangan. Isian manual.
import { Trash2 } from "lucide-react";
import type { ReportFinance, ReportFinanceRow } from "@jalajogja/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rupiah } from "@/lib/report-fields";
import { MAX_FINANCE_ROWS, monthLabel, monthlyRecap, totalOf } from "@/lib/report-finance";

const shown = (n: number) => (n ? n.toLocaleString("id-ID") : "");
const typed = (v: string) => Number(v.replace(/\D/g, "").slice(0, 14));

function Rows({ title, rows, onChange }: { title: string; rows: ReportFinanceRow[]; onChange: (rows: ReportFinanceRow[]) => void }) {
  const set = (i: number, patch: Partial<ReportFinanceRow>) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <Input aria-label={`${title}: kategori`} placeholder="Kategori" maxLength={150} value={r.label} onChange={(e) => set(i, { label: e.target.value })} />
          <Input aria-label={`${title}: jumlah`} placeholder="0" inputMode="numeric" className="w-40 text-right" value={shown(r.amount)}
            onChange={(e) => set(i, { amount: typed(e.target.value) })} />
          <button type="button" aria-label="Hapus baris" className="p-2 text-destructive" onClick={() => onChange(rows.filter((_, n) => n !== i))}>
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        {rows.length < MAX_FINANCE_ROWS
          ? <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, { label: "", amount: 0 }])}>Tambah {title.toLowerCase()}</Button>
          : <span />}
        {rows.length > 0 && <span className="text-sm">Total <b>{rupiah(totalOf(rows))}</b></span>}
      </div>
    </div>
  );
}

export function FinanceDetailEditor({ value, months, opening, onChange }: {
  value: ReportFinance; months: string[]; opening: number; onChange: (value: ReportFinance) => void;
}) {
  const recap = monthlyRecap(months, value.months, opening);
  const setMonth = (key: string, side: "in" | "out", amount: number) =>
    onChange({ ...value, months: { ...value.months, [key]: { ...(value.months[key] ?? { in: 0, out: 0 }), [side]: amount } } });
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-semibold">Lampiran Keuangan</h2>
        <p className="text-xs text-muted-foreground">Ikut tercetak di PDF sebagai lampiran. Boleh dikosongkan.</p>
      </div>
      <Rows title="Rincian Pemasukan" rows={value.income} onChange={(income) => onChange({ ...value, income })} />
      <Rows title="Rincian Pengeluaran" rows={value.expense} onChange={(expense) => onChange({ ...value, expense })} />
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Rekap Bulanan</h3>
        {recap.map((r) => (
          <div key={r.key} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[9rem_1fr_1fr_10rem]">
            <span className="col-span-2 text-sm sm:col-span-1">{monthLabel(r.key)}</span>
            {(["in", "out"] as const).map((side) => (
              <Input key={side} aria-label={`${monthLabel(r.key)}: ${side === "in" ? "pemasukan" : "pengeluaran"}`} inputMode="numeric"
                placeholder={side === "in" ? "Pemasukan" : "Pengeluaran"} className="text-right"
                value={shown(r[side])} onChange={(e) => setMonth(r.key, side, typed(e.target.value))} />
            ))}
            <span className="col-span-2 text-right text-xs text-muted-foreground sm:col-span-1">Saldo {rupiah(r.balance)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
