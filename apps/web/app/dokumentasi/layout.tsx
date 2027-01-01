import Link from "next/link";
import { DAFTAR_ISI } from "@/content/dokumentasi/daftar-isi";
import { MenuPanduan } from "@/components/dokumentasi/menu-panduan";
import { PlatformTrackingFetched } from "@/components/situs/platform-tracking";

// Dokumentasi pengguna: statis, tanpa database dan tanpa login. docs/rencana-dokumentasi.md
// Warna hijau mengikuti logo, hanya berlaku di halaman ini.
const WARNA = { "--primary": "#325619", "--primary-foreground": "#ffffff" } as React.CSSProperties;

const menu = DAFTAR_ISI.map((p) => ({
  id: p.id,
  judul: p.judul,
  kelompok: p.kelompok.map((k) => ({
    id: k.id,
    judul: k.judul,
    item: k.panduan.map((g) => ({
      slug: g.slug,
      judul: g.judul,
      cari: [g.judul, g.ringkasan, k.judul, ...(g.kataKunci ?? []), ...g.bagian.map((b) => b.judul)].join(" ").toLowerCase(),
    })),
  })),
}));

export default function DokumentasiLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={WARNA} className="min-h-screen bg-muted/40 text-foreground">
      <PlatformTrackingFetched />
      <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
        <header className="mb-6 rounded-xl border border-border bg-card p-4 md:p-6">
          <Link href="/dokumentasi" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-webane.svg" alt="Webane" width={146} height={36} className="h-9 w-auto" />
            <span>
              <span className="block text-lg font-semibold leading-tight">Dokumentasi Jalakarta</span>
              <span className="block text-sm text-muted-foreground">Panduan pemakaian untuk anggota, pengurus, dan produsen</span>
            </span>
          </Link>
        </header>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <MenuPanduan pembaca={menu} />
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
