"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, List, Search } from "lucide-react";

export type ItemMenu = { slug: string; judul: string; cari: string };
export type PembacaMenu = { id: string; judul: string; kelompok: { id: string; judul: string; item: ItemMenu[] }[] };

/** Kolom kiri: pilihan pembaca, pencarian, dan daftar isi pembaca itu saja. Di HP terlipat di balik tombol "Daftar isi". */
export function MenuPanduan({ pembaca }: { pembaca: PembacaMenu[] }) {
  const [, , idAktif, slugAktif] = usePathname().split("/");
  const [terbuka, setTerbuka] = useState(false);
  const [kata, setKata] = useState("");
  const kini = pembaca.find((p) => p.id === idAktif);

  const potongan = kata.toLowerCase().split(/\s+/).filter(Boolean);
  // Hasil dari pembaca yang sedang dibuka didahulukan, sisanya menyebut asalnya
  const hasil = potongan.length
    ? [...pembaca].sort((a, b) => Number(b === kini) - Number(a === kini))
      .map((p) => ({ p, item: p.kelompok.flatMap((k) => k.item).filter((i) => potongan.every((t) => i.cari.includes(t))) }))
      .filter((h) => h.item.length)
    : null;

  const tautan = (id: string, i: ItemMenu) => (
    <Link
      key={i.slug}
      href={`/dokumentasi/${id}/${i.slug}`}
      onClick={() => setTerbuka(false)}
      aria-current={i.slug === slugAktif ? "page" : undefined}
      className={`block rounded-md px-2.5 py-2 text-sm transition-colors ${i.slug === slugAktif
        ? "bg-primary/10 font-medium text-primary"
        : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
    >
      {i.judul}
    </Link>
  );

  return (
    <nav aria-label="Daftar isi dokumentasi" className="rounded-xl border border-border bg-card p-4 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
      <button
        type="button"
        onClick={() => setTerbuka(!terbuka)}
        aria-expanded={terbuka}
        className="flex w-full items-center gap-2 text-sm font-medium lg:hidden"
      >
        <List className="h-4 w-4" /> Daftar isi
        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${terbuka ? "rotate-180" : ""}`} />
      </button>

      <div className={`${terbuka ? "mt-4 block" : "hidden"} lg:mt-0 lg:block`}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={kata}
            onChange={(e) => setKata(e.target.value)}
            placeholder="Cari panduan..."
            aria-label="Cari panduan"
            className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {pembaca.map((p) => (
            <Link
              key={p.id}
              href={`/dokumentasi/${p.id}`}
              aria-current={p === kini ? "true" : undefined}
              className={`rounded-md border px-2 py-1.5 text-center text-sm transition-colors ${p === kini
                ? "border-primary bg-primary font-medium text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {p.judul}
            </Link>
          ))}
        </div>

        {hasil ? (
          <div className="mt-3 space-y-3">
            {hasil.length === 0 && <p className="px-2.5 py-2 text-sm text-muted-foreground">Panduan tidak ditemukan. Coba kata lain.</p>}
            {hasil.map(({ p, item }) => (
              <div key={p.id} className="space-y-1">
                <p className="border-b border-border pb-1.5 text-sm font-medium">{p.judul}</p>
                {item.map((i) => tautan(p.id, i))}
              </div>
            ))}
          </div>
        ) : kini && kini.kelompok.length === 1 ? (
          <div className="mt-3 space-y-1">{kini.kelompok[0]!.item.map((i) => tautan(kini.id, i))}</div>
        ) : kini && (
          <div key={kini.id} className="mt-3 space-y-2">
            {kini.kelompok.map((k) => (
              <details key={k.id} open={k.item.some((i) => i.slug === slugAktif)} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2 border-b border-border py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {k.judul}
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-1 pt-2">{k.item.map((i) => tautan(kini.id, i))}</div>
              </details>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
