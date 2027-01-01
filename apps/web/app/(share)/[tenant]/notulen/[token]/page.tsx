// Notulen yang dibagikan: baca + unduh tanpa masuk. Sengaja di luar layout publik supaya
// pelacak (Analytics, Pixel) tidak merekam alamat rahasianya.
import { notFound } from "next/navigation";
import { isActiveTenant } from "@/lib/tenant-active";
import { sharedMinutes, signedQr } from "@/lib/minutes-sign.server";
import { minutesPageSettings, notulenBodyHtml, signedFonts } from "@/lib/minutes-print.server";
import { minutesBodyCss, minutesDoc, minutesSignatureHtml } from "@/lib/minutes-doc";
import { documentBodyCss } from "@/lib/document-style";
import { SIGNATURE_CSS } from "@/lib/letter-signature-layout";
import { buildTenantThemeCss } from "@/lib/theme-palette";

export const metadata = { title: "Notulen Rapat", referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function SharedMinutesPage({ params }: { params: Promise<{ tenant: string; token: string }> }) {
  const { tenant: slug, token } = await params;
  if (!(await isActiveTenant(slug))) notFound();
  const row = await sharedMinutes(slug, token);
  if (!row) notFound();
  const s = await minutesPageSettings(slug, "");
  const signed = await signedQr(slug, row.id);
  const fonts = signedFonts(row.docFonts, signed) ?? s.fonts;
  const theme = buildTenantThemeCss({ primaryColor: s.color, secondaryColor: s.color, bodyFont: fonts.body, headingFont: fonts.heading });

  return (
    <main className="public-layout mx-auto w-full max-w-3xl space-y-4 px-4 py-8">
      <style>{theme + documentBodyCss(".body-notulen", fonts) + minutesBodyCss(".body-notulen", s.color) + SIGNATURE_CSS}</style>
      <div className="flex justify-end">
        <a href={`/api/minutes/share/${token}/pdf?slug=${slug}`} className="btn btn-primary btn-md">Unduh PDF</a>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-white p-4 text-black">
        <div className="body-notulen" dangerouslySetInnerHTML={{ __html: notulenBodyHtml(minutesDoc(row, s.org.name)) }} />
        <div dangerouslySetInnerHTML={{ __html: minutesSignatureHtml(row, signed) }} />
      </div>
    </main>
  );
}
