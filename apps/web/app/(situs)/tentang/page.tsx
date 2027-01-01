import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/seo/json-ld";
import { Teks } from "@/components/dokumentasi/teks";
import { apaItuJalakarta as isi } from "@/content/dokumentasi/panduan/perkenalan/apa-itu-jalakarta";
import { getPlatformIdentity } from "@/lib/platform-account.server";
import { alamatSitus } from "@/lib/alamat-situs";
import { platformOrganization } from "@/lib/platform-seo";

// Isi sama dengan panduan "Apa itu Jalakarta?" (satu sumber); alamat ini yang resmi untuk mesin pencari
export const metadata: Metadata = {
  title: "Tentang Jalakarta: platform organisasi IKPM Gontor",
  description: isi.ringkasan,
  alternates: { canonical: alamatSitus("/tentang") },
  openGraph: { type: "article", title: "Tentang Jalakarta", description: isi.ringkasan, url: alamatSitus("/tentang"), locale: "id_ID" },
};

export default async function AboutPage() {
  const { name, logoUrl } = await getPlatformIdentity();
  const paragraph = "mt-3 leading-relaxed text-foreground/80";
  return (
    <article className="mx-auto max-w-3xl space-y-10 px-4 py-12">
      <JsonLd data={[platformOrganization(name, logoUrl), {
        "@context": "https://schema.org", "@type": "AboutPage", name: isi.judul, url: alamatSitus("/tentang"),
        description: isi.ringkasan, dateModified: isi.diperbarui, inLanguage: "id-ID",
        about: { "@id": `${alamatSitus("")}/#organisasi` },
      }]} />
      <header>
        <h1 className="text-3xl font-bold">{isi.judul}</h1>
        <p className="mt-2 text-muted-foreground">{isi.ringkasan}</p>
      </header>
      {isi.bagian.map((b) => (
        <section key={b.id} id={b.id}>
          <h2 className="text-xl font-semibold">{b.judul}</h2>
          {b.teks?.map((t) => <p key={t} className={paragraph}><Teks>{t}</Teks></p>)}
          {b.poin && <ul className={`${paragraph} list-disc space-y-2 pl-5`}>{b.poin.map((t) => <li key={t}><Teks>{t}</Teks></li>)}</ul>}
          {b.langkah?.map((l) => (
            <div key={l.judul} className="mt-4 border-l-2 border-border pl-4">
              <h3 className="font-medium">{l.judul}</h3>
              {l.teks?.map((t) => <p key={t} className="mt-1 leading-relaxed text-foreground/80"><Teks>{t}</Teks></p>)}
            </div>
          ))}
        </section>
      ))}
      <p className="border-t border-border pt-6 text-sm">
        <Link href="/daftar" className="underline">Daftarkan organisasi Anda</Link> atau baca <Link href="/dokumentasi" className="underline">panduan pemakaian</Link>.
      </p>
    </article>
  );
}
