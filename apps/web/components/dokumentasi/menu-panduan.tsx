"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, List, Search } from "lucide-react";

export type ItemMenu = { slug: string; judul: string; cari: string };
export type KelompokMenu = { id: string; judul: string; pembaca: string; item: ItemMenu[] };

/** Kolom kiri: pencarian dan daftar isi. Di HP terlipat di balik tombol "Daftar isi". */
export function MenuPanduan({ kelompok }: { kelompok: KelompokMenu[] }) {
  const pathname = usePathname();
  const [terbuka, setTerbuka] = useState(false);
  const [kata, setKata] = useState("");
  const aktif = pathname.split("/")[2];

  const potongan = kata.toLowerCase().split(/\s+/).filter(Boolean);
  const hasil = potongan.length
    ? kelompok.flatMap((k) => k.item).filter((i) => potongan.every((p) => i.cari.includes(p)))
    : null;

  const tautan = (i: ItemMenu) => (
    <Link
      key={i.slug}
      href={`/dokumentasi/${i.slug}`}
      onClick={() => setTerbuka(false)}
      aria-current={i.slug === aktif ? "page" : undefined}
      className={`block rounded-md px-2.5 py-2 text-sm transition-colors ${i.slug === aktif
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

        {hasil ? (
          <div className="mt-3 space-y-1">
            {hasil.length ? hasil.map(tautan) : <p className="px-2.5 py-2 text-sm text-muted-foreground">Panduan tidak ditemukan. Coba kata lain.</p>}
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {kelompok.map((k) => (
              <details key={k.id} open={k.item.some((i) => i.slug === aktif) || kelompok.length === 1} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2 border-b border-border py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  <span>{k.judul}{k.pembaca !== "semua" && <span className="font-normal text-muted-foreground"> ({k.pembaca})</span>}</span>
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-1 pt-2">{k.item.map(tautan)}</div>
              </details>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
