import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signedQr } from "@/lib/minutes-sign.server";
import { MinutesPreview } from "@/components/minutes/minutes-preview";
import { getMinutes, minutesAccess } from "@/lib/minutes.server";
import { KOP_CSS, minutesPageSettings, signedFonts } from "@/lib/minutes-print.server";
import { minutesDoc, minutesSignatureHtml, textKopHtml } from "@/lib/minutes-doc";

export default async function MinutesPreviewPage({ params }: { params: Promise<{ tenant: string; id: string }> }) {
  const { tenant: slug, id } = await params;
  const access = await minutesAccess(slug);
  if (!access) redirect(`/app/${slug}/dashboard`);
  const row = await getMinutes(slug, access, id);
  if (!row) notFound();
  const s = await minutesPageSettings(slug, access.tenant.name);
  const signed = await signedQr(slug, row.id);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-3 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/app/${slug}/notulensi/${row.id}`} className="text-sm text-muted-foreground hover:underline">← Kembali ke notulen</Link>
        <Button asChild>
          <a href={`/api/minutes/${row.id}/pdf?slug=${slug}`} target="_blank" rel="noreferrer">Buka PDF</a>
        </Button>
      </div>
      <MinutesPreview content={minutesDoc(row, s.org.name)} paper={s.paper} margins={s.margins} fonts={signedFonts(row.docFonts, signed) ?? s.fonts}
        header={s.headerUrl ? { src: s.headerUrl, gap: s.headerGap } : null}
        footer={s.footerUrl ? { src: s.footerUrl, gap: s.footerGap } : null}
        before={s.headerUrl ? "" : textKopHtml(s.org)} after={minutesSignatureHtml(row, signed)}
        kopCss={KOP_CSS} color={s.color} />
    </div>
  );
}
