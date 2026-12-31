"use client";

// Pratinjau berhalaman: editor Surat dalam mode baca.
import { DocumentEditor } from "@/components/document/document-editor";
import { SIGNATURE_CSS } from "@/lib/letter-signature-layout";
import type { Margins, Paper } from "@/lib/document-style";
import { minutesBodyCss } from "@/lib/minutes-doc";

export function MinutesPreview({ content, paper, margins, font, header, footer, before, after, kopCss, fontUrl, color }: {
  content: string; paper: Paper; margins: Margins; font: string;
  header: { src: string; gap: number } | null; footer: { src: string; gap: number } | null;
  before: string; after: string; kopCss: string; fontUrl: string | null; color: string;
}) {
  const scoped = (css: string) => css.replace(/^(\s*)\.(?=[a-z])/gm, "$1.doc-body .");
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {fontUrl && <link rel="stylesheet" href={fontUrl} />}
      <DocumentEditor content={content} editable={false} toolbar={false} paper={paper} margins={margins} font={font}
        header={header} footer={footer} before={before} after={after}
        extraCss={minutesBodyCss(".doc-body", color) + scoped(kopCss) + scoped(SIGNATURE_CSS) + ".doc-body .org-name { margin: 0; } .doc-body .doc-part { text-align: left; } .doc-body .doc-part p { margin: 0; min-height: 0; } .doc-body .handle { display: none; } .doc-body > div:has(> table) { margin-bottom: 10px; }"} />
    </>
  );
}
