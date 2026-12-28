"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import type { TrackingConfig } from "@/lib/tracking-ids";

// Script pelacakan front-end publik — docs/arsitektur-seo.md § 3.2. Client component (perlu tahu alamat halaman).
// `config` WAJIB hasil getTrackingConfig() (sudah divalidasi regex) — nilainya aman
// diinterpolasi ke template tetap di bawah. JANGAN pernah kirim string mentah dari request.
export function TrackingScripts({ config }: { config: TrackingConfig }) {
  const pathname = usePathname() ?? "";
  // Alamat halaman ini berisi token rahasia — jangan pernah dikirim ke pihak ketiga
  if (/\/(sign|surat|kesediaan|verify|verifikasi|invite|forgot-password|reset-password|aktivasi)(\/|$)/.test(pathname)) return null;
  const { gtm, ga4, pixel } = config;
  // Alamat tagihan membuka data pembeli: GA4 memakai alamat samaran; Pixel tidak dimuat (pembelian dikirim
  // lewat gambar tanpa referrer, lib/track.ts). Tautan menuju tagihan WAJIB muat halaman penuh (bukan <Link>).
  const isInvoice = /\/invoice\//.test(pathname);
  return (
    <>
      {gtm && (
        <>
          <Script id="gtm-init" strategy="afterInteractive">{
            `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`
          }</Script>
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtm}`}
              height="0" width="0" style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      )}

      {ga4 && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">{
            `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}'${isInvoice ? ",{page_location:location.origin+'/invoice',page_referrer:''}" : ""});`
          }</Script>
        </>
      )}

      {pixel && isInvoice && <span hidden data-pixel-beacon={pixel} />}

      {pixel && !isInvoice && (
        <>
          <Script id="meta-pixel-init" strategy="afterInteractive">{
            `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`
          }</Script>
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img height="1" width="1" style={{ display: "none" }} alt=""
              src={`https://www.facebook.com/tr?id=${pixel}&ev=PageView&noscript=1`} />
          </noscript>
        </>
      )}
    </>
  );
}
