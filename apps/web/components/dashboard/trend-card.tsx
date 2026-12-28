"use client";

import { useState } from "react";
import { Combobox } from "@/components/ui/combobox";
import { TrendAreaChart, type TrendSeries } from "@/components/dashboard/income-expense-chart";
import type { TrendSet } from "@/lib/trend-series";

const PERIODS = [
  { value: "monthly", label: "Bulanan" },
  { value: "yearly",  label: "Tahunan" },
];

/** Kartu grafik tren dengan pilihan Bulanan/Tahunan. Data kedua periode dihitung di server. */
export function TrendCard({ title, data, series, format, emptyText }: {
  title:     string;
  data:      TrendSet;
  series:    [TrendSeries, TrendSeries];
  format:    "rupiah" | "number";
  emptyText: string;
}) {
  const [period, setPeriod] = useState<keyof TrendSet>("monthly");

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{period === "monthly" ? "12 bulan terakhir" : "Per tahun"}</p>
        </div>
        <Combobox
          className="h-8 w-32 text-xs"
          options={PERIODS}
          value={period}
          onValueChange={(v) => setPeriod(v === "yearly" ? "yearly" : "monthly")}
        />
      </div>
      <div className="mb-2 flex items-center gap-4 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} /> {s.label}
          </span>
        ))}
      </div>
      <TrendAreaChart
        data={data[period].map((p) => ({ x: p.label, a: p.a, b: p.b }))}
        series={series}
        format={format}
        emptyText={emptyText}
      />
    </div>
  );
}
