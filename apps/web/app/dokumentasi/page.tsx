import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cariPembaca, DAFTAR_ISI, panduanPembaca } from "@/content/dokumentasi/daftar-isi";
import { DaftarPanduan } from "@/components/dokumentasi/daftar-panduan";
import { alamatSitus } from "@/lib/alamat-situs";

export const metadata: Metadata = {
  title: "Dokumentasi Jalakarta",
  description: "Panduan bergambar memakai Jalakarta untuk anggota, pengurus organisasi, dan produsen. Langkah demi langkah, dengan bahasa sederhana.",
  alternates: { canonical: alamatSitus("/dokumentasi") },
};

export default function HalamanDokumentasi() {
  const perkenalan = cariPembaca("perkenalan")!;
  return (
    <div className="rounded-xl border border-border bg-card p-5 md:p-8">
      <h1 className="text-2xl font-semibold md:text-3xl">Ada yang bisa kami bantu?</h1>
      <p className="mt-2 text-muted-foreground">Pilih yang sesuai dengan Anda, atau ketik yang Anda cari di kolom pencarian.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {DAFTAR_ISI.filter((p) => p !== perkenalan).map((p) => (
          <Link key={p.id} href={`/dokumentasi/${p.id}`} className="flex flex-col rounded-lg border border-border p-5 transition-colors hover:border-primary hover:bg-primary/5">
            <span className="text-lg font-semibold">{p.judul}</span>
            <span className="mt-1 text-sm text-muted-foreground">{p.keterangan}</span>
            <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-medium text-primary">{panduanPembaca(p).length} panduan <ArrowRight className="h-4 w-4" /></span>
          </Link>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{perkenalan.judul}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Baca ini dulu kalau Anda baru mengenal Jalakarta.</p>
        <DaftarPanduan panduan={panduanPembaca(perkenalan)} />
      </section>
    </div>
  );
}
