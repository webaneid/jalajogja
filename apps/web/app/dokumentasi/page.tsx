import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { alamatPanduan, DAFTAR_ISI, PEMBACA } from "@/content/dokumentasi/daftar-isi";
import { alamatSitus } from "@/lib/alamat-situs";

export const metadata: Metadata = {
  title: "Dokumentasi Jalakarta",
  description: "Panduan bergambar memakai Jalakarta untuk anggota, pengurus organisasi, dan produsen. Langkah demi langkah, dengan bahasa sederhana.",
  alternates: { canonical: alamatSitus("/dokumentasi") },
};

export default function HalamanDokumentasi() {
  return (
    <div className="rounded-xl border border-border bg-card p-5 md:p-8">
      <h1 className="text-2xl font-semibold md:text-3xl">Ada yang bisa kami bantu?</h1>
      <p className="mt-2 text-muted-foreground">Pilih yang sesuai dengan Anda, atau ketik yang Anda cari di kolom pencarian.</p>

      <div className="mt-8 space-y-8">
        {PEMBACA.map((p) => {
          const kelompok = DAFTAR_ISI.filter((k) => k.pembaca === p.id);
          return (
            <section key={p.id} id={p.id} className="scroll-mt-6 rounded-lg border border-border p-5">
              <h2 className="text-lg font-semibold">{p.judul}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{p.keterangan}</p>
              {kelompok.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Panduannya sedang disiapkan.</p>}
              {kelompok.map((k) => (
                <div key={k.id} className="mt-4">
                  <h3 className="text-sm font-medium">{k.judul}</h3>
                  <ul className="mt-2 divide-y divide-border border-y border-border">
                    {k.panduan.map((g) => (
                      <li key={g.slug}>
                        <Link href={alamatPanduan(g.slug)} className="flex items-center gap-3 py-3 hover:text-primary">
                          <span className="min-w-0">
                            <span className="block text-sm font-medium">{g.judul}</span>
                            <span className="block text-sm text-muted-foreground">{g.ringkasan}</span>
                          </span>
                          <ChevronRight className="ml-auto h-4 w-4 shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
