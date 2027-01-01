import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { PlatformTracking } from "@/components/situs/platform-tracking";
import { getPlatformTracking } from "@/lib/platform-tracking.server";
import { alamatSitus } from "@/lib/alamat-situs";
import Link from "next/link";
import { getCurrentSession } from "@/lib/tenant";
import { getPlatformIdentity } from "@/lib/platform-account.server";
import { foregroundFor } from "@/lib/theme-palette";
import { toWaDigits, displayPhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { google, bing } = await getPlatformTracking();
  return {
    metadataBase: new URL(alamatSitus("")),
    verification: {
      ...(google && { google }),
      ...(bing && { other: { "msvalidate.01": bing } }),
    },
  };
}

// Situs Jalakarta sendiri (jalakarta.com). Di domain tenant, "/" sudah dialihkan middleware ke website tenant.
export default async function PlatformSiteLayout({ children }: { children: React.ReactNode }) {
  const [brand, session, tracking] = await Promise.all([getPlatformIdentity(), getCurrentSession(), getPlatformTracking()]);
  const style = { "--primary": brand.color, "--primary-foreground": foregroundFor(brand.color) } as CSSProperties;

  return (
    <div style={style} className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold">
            {brand.logoUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={brand.logoUrl} alt={brand.name} className="h-9 max-w-40 object-contain" />
              : <span className="text-lg">{brand.name}</span>}
          </Link>
          <nav className="flex items-center gap-2">
            {session?.user
              ? <Link href="/mulai" className="btn btn-primary btn-sm">Akun saya</Link>
              : <>
                  <Link href="/masuk" className="btn btn-ghost btn-sm">Masuk</Link>
                  <Link href="/daftar" className="btn btn-primary btn-sm">Daftar</Link>
                </>}
          </nav>
        </div>
      </header>
      <PlatformTracking config={tracking} />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
          <div className="space-y-1">
            <p className="font-semibold text-foreground">{brand.name}</p>
            {brand.address && <p className="max-w-sm whitespace-pre-line">{brand.address}</p>}
            {brand.email && <p><a href={`mailto:${brand.email}`} className="underline">{brand.email}</a></p>}
            {brand.whatsapp && (
              <p><a href={`https://wa.me/${toWaDigits(brand.whatsapp)}`} target="_blank" rel="noopener noreferrer" className="underline">WhatsApp {displayPhone(brand.whatsapp)}</a></p>
            )}
          </div>
          <div className="flex gap-4">
            <Link href="/tentang" className="underline">Tentang</Link>
            <Link href="/dokumentasi" className="underline">Panduan</Link>
            <Link href="/syarat" className="underline">Syarat Layanan</Link>
            <Link href="/privasi" className="underline">Kebijakan Privasi</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
