import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentSession } from "@/lib/tenant";
import { getPlatformIdentity } from "@/lib/platform-account.server";
import { JsonLd } from "@/components/seo/json-ld";
import { alamatSitus } from "@/lib/alamat-situs";
import { platformOrganization, platformWebsite } from "@/lib/platform-seo";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getPlatformIdentity();
  const title = `${name}: platform organisasi IKPM Gontor`;
  const description = "Website, keanggotaan, surat, keuangan, dan kegiatan organisasi IKPM Gontor dalam satu tempat.";
  return { title, description, alternates: { canonical: alamatSitus("/") }, openGraph: { title, description, type: "website", url: alamatSitus("/"), siteName: name, locale: "id_ID" } };
}

const TYPES = [
  ["PC IKPM (Cabang)", "Pimpinan cabang resmi IKPM. SK dari PP IKPM boleh dilampirkan."],
  ["Forum", "Komunitas di bawah IKPM, misalnya forum bisnis. SK dari PP IKPM boleh dilampirkan."],
  ["Marhalah (Angkatan)", "Angkatan alumni KMI, dengan surat pernyataan dari Ketua Marhalah."],
];
const STEPS = ["Buat akun dengan Google atau email", "Lengkapi data diri", "Ajukan organisasi Anda", "Diperiksa dan disetujui, dashboard siap dipakai"];
const FEATURES = ["Website organisasi", "Data anggota", "Surat dan tanda tangan digital", "Keuangan", "Event dan donasi", "Laporan tahunan"];

export default async function PlatformHome() {
  const [{ name, logoUrl }, session] = await Promise.all([getPlatformIdentity(), getCurrentSession()]);

  return (
    <div className="mx-auto max-w-7xl space-y-16 px-4 py-16">
      <JsonLd data={[platformOrganization(name, logoUrl), platformWebsite(name)]} />
      <section className="mx-auto max-w-2xl space-y-5 text-center">
        <h1 className="text-3xl font-bold sm:text-5xl">Satu tempat untuk organisasi IKPM Gontor</h1>
        <p className="text-muted-foreground sm:text-lg">
          {name} adalah platform tertutup untuk PC IKPM, forum, dan marhalah. Setiap organisasi diperiksa sebelum bergabung.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={session?.user ? "/mulai" : "/daftar"} className="btn btn-primary btn-lg">
            {session?.user ? "Lanjutkan" : "Daftarkan organisasi"}
          </Link>
          {!session?.user && <Link href="/masuk" className="btn btn-outline-dark btn-lg">Masuk</Link>}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-center text-2xl font-bold">Siapa yang bisa mendaftar</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TYPES.map(([title, text]) => (
            <div key={title} className="rounded-xl border border-border p-5">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-center text-2xl font-bold">Cara bergabung</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step} className="rounded-xl border border-border p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
              <p className="mt-3 text-sm">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4 text-center">
        <h2 className="text-2xl font-bold">Yang tersedia</h2>
        <ul className="flex flex-wrap justify-center gap-2">
          {FEATURES.map((f) => <li key={f} className="rounded-full border border-border px-4 py-1.5 text-sm">{f}</li>)}
        </ul>
      </section>
    </div>
  );
}
