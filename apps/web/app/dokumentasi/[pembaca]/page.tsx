import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cariPembaca, DAFTAR_ISI } from "@/content/dokumentasi/daftar-isi";
import { DaftarPanduan } from "@/components/dokumentasi/daftar-panduan";
import { alamatSitus } from "@/lib/alamat-situs";

export const dynamicParams = false;
export const generateStaticParams = () => DAFTAR_ISI.map((p) => ({ pembaca: p.id }));

type Props = { params: Promise<{ pembaca: string }> };
const judulHalaman = (judul: string) => (judul === "Perkenalan" ? "Perkenalan Jalakarta" : `Dokumentasi ${judul}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = cariPembaca((await params).pembaca);
  if (!p) return {};
  const title = judulHalaman(p.judul), url = alamatSitus(`/dokumentasi/${p.id}`);
  return {
    title: p.id === "perkenalan" ? title : `${title} Jalakarta`,
    description: p.keterangan,
    alternates: { canonical: url },
    openGraph: { type: "website", title, description: p.keterangan, url, siteName: "Dokumentasi Jalakarta", locale: "id_ID" },
  };
}

export default async function HalamanPembaca({ params }: Props) {
  const p = cariPembaca((await params).pembaca);
  if (!p) notFound();
  return (
    <div className="rounded-xl border border-border bg-card p-5 md:p-8">
      <h1 className="text-2xl font-semibold md:text-3xl">{judulHalaman(p.judul)}</h1>
      <p className="mt-2 text-muted-foreground">{p.keterangan}</p>
      {p.kelompok.length === 0 && <p className="mt-6 text-muted-foreground">Panduannya sedang disiapkan.</p>}
      {p.kelompok.map((k) => (
        <section key={k.id} id={k.id} className="mt-8 scroll-mt-6">
          {p.kelompok.length > 1 && <h2 className="text-lg font-semibold">{k.judul}</h2>}
          <DaftarPanduan panduan={k.panduan} />
        </section>
      ))}
    </div>
  );
}
