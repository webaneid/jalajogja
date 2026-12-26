"use client";

// Isian "apa yang dijual/disediakan" dan "apa yang dicari" — SATU komponen untuk usaha, profesional,
// pesantren, di /akun maupun admin. Kedua arah memakai kamus yang sama.

import * as React from "react";
import { X, Search, Check, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useTerms, type TermOption } from "./use-terms";

type Direction = "offer" | "need";

const COPY = {
  offer: {
    title: "Produk, Jasa, atau Layanan yang Anda Sediakan",
    hint: "Sebutkan apa yang Anda tawarkan agar anggota yang membutuhkannya dapat dengan mudah menemukan Anda.",
    search: "Contoh: Jasa desain grafis, katering harian, konsultan pajak...",
  },
  need: {
    title: "Produk, Jasa, atau Layanan yang Anda Cari",
    hint: "Sebutkan apa yang sedang Anda butuhkan agar Anda bisa dipertemukan dengan penyedia yang tepat.",
    search: "Contoh: Supplier kemasan, jasa pengiriman, fotografer produk...",
  },
} as const;

/** Semua kata ketikan harus ada di nama atau sinonim. */
function matches(t: TermOption, query: string) {
  const hay = [t.name, ...t.synonyms].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export function EcosystemPicker({ direction, value, onChange, disabled, required }: {
  direction: Direction; value: string[]; onChange: (v: string[]) => void; disabled?: boolean; required?: boolean;
}) {
  const terms = useTerms();
  const [query, setQuery] = React.useState("");
  const [group, setGroup] = React.useState<string | null>(null);
  const copy = COPY[direction];
  const q = query.trim();

  const has = (name: string) => value.some((v) => v.toLowerCase() === name.toLowerCase());
  const toggle = (name: string) =>
    onChange(has(name) ? value.filter((v) => v.toLowerCase() !== name.toLowerCase()) : [...value, name]);
  const add = (name: string) => { if (!has(name)) onChange([...value, name]); setQuery(""); };

  const groups = React.useMemo(() => [...new Set(terms.map((t) => t.group))], [terms]);
  const list = q ? terms.filter((t) => matches(t, q)).slice(0, 30) : group ? terms.filter((t) => t.group === group) : [];
  const exact = terms.find((t) => [t.name, ...t.synonyms].some((s) => s.toLowerCase() === q.toLowerCase()));
  const other = (t: TermOption) => (direction === "offer" ? t.needs : t.offers);

  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium text-foreground">
          {copy.title}{required && <span className="text-destructive ml-0.5">*</span>}
        </p>
        <p className="text-xs text-muted-foreground">{copy.hint}</p>
        {!disabled && <p className="text-xs text-muted-foreground">Ketik lalu tekan Enter, satu per satu.</p>}
      </div>

      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs text-primary">
              {v}
              {!disabled && (
                <button type="button" onClick={() => toggle(v)} aria-label={`Hapus ${v}`} className="hover:opacity-70">
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {!disabled && (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault(); // jangan menyimpan form
                if (q) add(exact?.name ?? (list.length === 1 ? list[0].name : q));
              }}
              placeholder={copy.search}
              className="h-9 pl-8 text-sm"
              aria-label={copy.title}
            />
          </div>

          {!q && (
            <div className="flex flex-wrap gap-1.5">
              {groups.map((g) => (
                <button key={g} type="button" onClick={() => setGroup(group === g ? null : g)}
                  className={`rounded-full border border-border px-2.5 py-1 text-xs ${group === g ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}>
                  {g}
                </button>
              ))}
            </div>
          )}

          {(list.length > 0 || (q && !exact)) && (
            <ul className="max-h-60 overflow-y-auto rounded-md border border-border">
              {list.map((t) => (
                <li key={t.name}>
                  <button type="button" onClick={() => { toggle(t.name); setQuery(""); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                    <Check className={`h-4 w-4 shrink-0 ${has(t.name) ? "text-primary" : "invisible"}`} />
                    <span className="flex-1">{t.name}</span>
                    {other(t) > 0 && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {other(t)} {direction === "offer" ? "mencari" : "menyediakan"}
                      </span>
                    )}
                  </button>
                </li>
              ))}
              {q && !exact && (
                <li>
                  <button type="button" onClick={() => add(q)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                    <Plus className="h-4 w-4 shrink-0" /> Belum ada di daftar? Tambahkan &ldquo;{q}&rdquo;
                  </button>
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Bingkai berjudul untuk isian sinergi — sama di semua form dan halaman Sinergi. */
export function SinergiBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6 rounded-xl border border-border p-4 sm:p-5">
      <div className="border-b border-border pb-3">
        <p className="text-base font-bold text-foreground">Form Sinergi</p>
        <p className="text-sm font-semibold text-primary">Saling Cari, Saling Ketemu</p>
        <p className="text-xs text-muted-foreground">Temukan yang Dibutuhkan. Tawarkan yang Dimiliki.</p>
      </div>
      {children}
    </div>
  );
}

export function EcosystemPairPicker({ offered, needed, onOffered, onNeeded, disabled, offerRequired }: {
  offered: string[]; needed: string[];
  onOffered: (v: string[]) => void; onNeeded: (v: string[]) => void; disabled?: boolean; offerRequired?: boolean;
}) {
  return (
    <SinergiBox>
      <EcosystemPicker direction="offer" value={offered} onChange={onOffered} disabled={disabled} required={offerRequired} />
      <EcosystemPicker direction="need" value={needed} onChange={onNeeded} disabled={disabled} />
    </SinergiBox>
  );
}
