import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { alamatPanduan, cariPembaca, DAFTAR_ISI, panduanPembaca } from "@/content/dokumentasi/daftar-isi";
import ukuranGambar from "@/content/dokumentasi/ukuran-gambar.json";
import type { Bagian, Gambar } from "@/content/dokumentasi/tipe";
import { GambarPanduan } from "@/components/dokumentasi/gambar-panduan";
import { Teks } from "@/components/dokumentasi/teks";
import { alamatSitus } from "@/lib/alamat-situs";

export const dynamicParams = false;
export const generateStaticParams = () => DAFTAR_ISI.flatMap((p) => panduanPembaca(p).map(({ slug }) => ({ pembaca: p.id, slug })));

type Props = { params: Promise<{ pembaca: string; slug: string }> };

async function ambil({ params }: Props) {
  const { pembaca: id, slug } = await params;
  const pembaca = cariPembaca(id), panduan = pembaca && panduanPembaca(pembaca).find((g) => g.slug === slug);
  return pembaca && panduan ? { pembaca, p: panduan } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const isi = await ambil(props);
  if (!isi) return {};
  const { p, pembaca } = isi;
  const url = alamatSitus(p.slug === "apa-itu-jalakarta" ? "/tentang" : alamatPanduan(p.slug));
  return {
    title: pembaca.id === "perkenalan" ? `${p.judul} | Dokumentasi Jalakarta` : `${p.judul} | Dokumentasi ${pembaca.judul} Jalakarta`,
    description: p.ringkasan,
    alternates: { canonical: url },
    openGraph: { type: "article", title: p.judul, description: p.ringkasan, url, siteName: "Dokumentasi Jalakarta", locale: "id_ID" },
  };
}

const tanggal = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function TampilGambar({ slug, gambar }: { slug: string; gambar: Gambar }) {
  const ukuran = ukuranGambar as unknown as Record<string, [number, number] | undefined>;
  const kunci = `${slug}/${gambar.berkas}`, layar = ukuran[kunci];
  if (!layar) throw new Error(`Gambar belum ada: ${kunci}`);
  return <GambarPanduan dasar={`/gambar-dokumentasi/${kunci}`} alt={gambar.alt} layar={layar} hp={ukuran[`${kunci}-hp`]} />;
}

function TampilBagian({ slug, bagian, nomorAwal }: { slug: string; bagian: Bagian; nomorAwal: number }) {
  return (
    <section id={bagian.id} className="scroll-mt-6">
      <h2 className="text-xl font-semibold">{bagian.judul}</h2>
      {bagian.teks?.map((t) => <p key={t} className="mt-3 leading-relaxed text-foreground/80"><Teks>{t}</Teks></p>)}
      {bagian.poin && (
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-foreground/80">
          {bagian.poin.map((t) => <li key={t}><Teks>{t}</Teks></li>)}
        </ul>
      )}
      {bagian.tabel && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>{bagian.tabel.kepala.map((t) => <th key={t} scope="col" className="px-3 py-2.5 sm:px-4 font-semibold">{t}</th>)}</tr>
            </thead>
            <tbody>
              {bagian.tabel.baris.map(([judul, ...isi]) => (
                <tr key={judul} className="border-t border-border">
                  <th scope="row" className="px-3 py-2.5 sm:px-4 font-medium">{judul}</th>
                  {isi.map((t, i) => <td key={i} className="px-3 py-2.5 sm:px-4 text-foreground/80">{t}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {bagian.gambar && <TampilGambar slug={slug} gambar={bagian.gambar} />}
      {bagian.langkah && (
        <ol start={nomorAwal} className="mt-5 space-y-8">
          {bagian.langkah.map((l, i) => (
            <li key={l.judul} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
              <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{nomorAwal + i}</span>
              <div className="min-w-0 pt-1">
                <p className="font-medium"><Teks>{l.judul}</Teks></p>
                {l.teks?.map((t) => <p key={t} className="mt-2 leading-relaxed text-foreground/80"><Teks>{t}</Teks></p>)}
              </div>
              {l.gambar && <div className="col-span-2 sm:col-span-1 sm:col-start-2"><TampilGambar slug={slug} gambar={l.gambar} /></div>}
            </li>
          ))}
        </ol>
      )}
      {bagian.masalah && (
        <div className="mt-4 space-y-3">
          {bagian.masalah.map((m) => (
            <div key={m.masalah} className="rounded-lg border border-border p-4">
              <h3 className="text-sm font-semibold"><Teks>{m.masalah}</Teks></h3>
              <p className="mt-1.5 text-sm leading-relaxed text-foreground/80"><Teks>{m.solusi}</Teks></p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default async function HalamanPanduan(props: Props) {
  const isi = await ambil(props);
  if (!isi) notFound();
  const { p, pembaca } = isi, semua = panduanPembaca(pembaca);
  const urutan = semua.indexOf(p);
  const sebelum = semua[urutan - 1], sesudah = semua[urutan + 1];
  // Nomor langkah bersambung antarbagian, supaya "langkah 7" hanya ada satu
  const awal = p.bagian.map((_, i) => 1 + p.bagian.slice(0, i).reduce((n, b) => n + (b.langkah?.length ?? 0), 0));

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_14rem]">
      <article className="rounded-xl border border-border bg-card p-5 md:p-8">
        <p className="mb-2 text-sm text-muted-foreground">
          <Link href="/dokumentasi" className="hover:text-primary">Dokumentasi</Link> / <Link href={`/dokumentasi/${pembaca.id}`} className="hover:text-primary">{pembaca.judul}</Link>
        </p>
        <h1 className="text-2xl font-semibold md:text-3xl">{p.judul}</h1>
        <p className="mt-2 text-muted-foreground">{p.ringkasan}</p>
        <p className="mt-2 text-xs text-muted-foreground">Diperbarui {tanggal(p.diperbarui)}</p>

        <dl className="mt-6 space-y-2 rounded-lg bg-primary/5 p-4 text-sm">
          <div><dt className="inline font-semibold">Untuk siapa: </dt><dd className="inline text-foreground/80"><Teks>{p.untuk}</Teks></dd></div>
          <div><dt className="inline font-semibold">Hak akses: </dt><dd className="inline text-foreground/80"><Teks>{p.akses}</Teks></dd></div>
        </dl>

        <div className="mt-8 space-y-10">
          {p.bagian.map((b, i) => <TampilBagian key={b.id} slug={p.slug} bagian={b} nomorAwal={awal[i]!} />)}
        </div>

        {(sebelum || sesudah) && (
          <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-border pt-6">
            {sebelum && <Link href={alamatPanduan(sebelum.slug)} className="btn btn-outline-dark btn-sm max-w-full"><ChevronLeft className="h-4 w-4 shrink-0" /><span className="truncate">{sebelum.judul}</span></Link>}
            {sesudah && <Link href={alamatPanduan(sesudah.slug)} className="btn btn-primary btn-sm ml-auto max-w-full"><span className="truncate">{sesudah.judul}</span><ChevronRight className="h-4 w-4 shrink-0" /></Link>}
          </div>
        )}
      </article>

      <nav aria-label="Di halaman ini" className="sticky top-6 hidden rounded-xl border border-border bg-card p-4 xl:block">
        <p className="text-sm font-medium">Di halaman ini</p>
        <ul className="mt-2 space-y-1">
          {p.bagian.map((b) => <li key={b.id}><a href={`#${b.id}`} className="block py-1 text-sm text-muted-foreground hover:text-primary">{b.judul}</a></li>)}
        </ul>
      </nav>
    </div>
  );
}
