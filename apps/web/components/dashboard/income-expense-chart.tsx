"use client";

import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";

type DayPoint = { date: string; income: number; expense: number };

function formatShortRupiah(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000)     return `${Math.round(n / 1_000)}rb`;
  return String(n);
}

function formatRupiah(n: number): string {
  return "Rp " + new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0 }).format(n);
}

export type TrendSeries = { label: string; color: string };
type TrendRow = { x: string; a: number; b: number };

const formatNumber = (n: number) => n.toLocaleString("id-ID");

/** Grafik area dua deret — dipakai grafik harian di bawah dan TrendCard (bulanan/tahunan). */
export function TrendAreaChart({ data, series, format, emptyText, formatX = (x) => x, interval = "preserveStartEnd" }: {
  data:      TrendRow[];
  series:    [TrendSeries, TrendSeries];
  format:    "rupiah" | "number";
  emptyText: string;
  formatX?:  (x: string) => string;
  interval?: number | "preserveStartEnd";
}) {
  if (!data.some((d) => d.a > 0 || d.b > 0)) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.color} id={`fill-${s.color.slice(1)}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={s.color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border" />
          <XAxis dataKey="x" tickFormatter={formatX} tick={{ fontSize: 11 }} interval={interval} axisLine={false} tickLine={false} />
          <YAxis
            tickFormatter={format === "rupiah" ? formatShortRupiah : formatNumber}
            allowDecimals={false}
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            labelFormatter={(v) => formatX(String(v))}
            formatter={(value, name) => [
              format === "rupiah" ? formatRupiah(Number(value)) : formatNumber(Number(value)),
              name === "a" ? series[0].label : series[1].label,
            ]}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          {(["a", "b"] as const).map((key, i) => (
            <Area key={key} type="monotone" dataKey={key} name={key} stroke={series[i]!.color}
              fill={`url(#fill-${series[i]!.color.slice(1)})`} strokeWidth={2} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatTickDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function IncomeExpenseChart({ data, labels = { income: "Pemasukan", expense: "Pengeluaran" }, emptyText = "Belum ada transaksi 30 hari terakhir." }: { data: DayPoint[]; labels?: { income: string; expense: string }; emptyText?: string }) {
  return (
    <TrendAreaChart
      data={data.map((d) => ({ x: d.date, a: d.income, b: d.expense }))}
      series={[{ label: labels.income, color: "#16a34a" }, { label: labels.expense, color: "#dc2626" }]}
      format="rupiah"
      emptyText={emptyText}
      formatX={formatTickDate}
      interval={4}
    />
  );
}
