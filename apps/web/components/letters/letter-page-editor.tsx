"use client";

// Editor surat berhalaman: kop, identitas, tujuan, isi, dan tanda tangan di kertas yang sama dengan PDF.
import { useEffect, useMemo, useState } from "react";
import { DocumentEditor } from "@/components/document/document-editor";
import { getLetterPageSettingsAction } from "@/app/(dashboard)/app/[tenant]/letters/actions";
import { escapeHtml, LETTER_PARTS_CSS, renderIdentitasSurat, renderTujuanSurat } from "@/lib/letter-parts";
import { renderSignatureBlockHtml, SIGNATURE_CSS, type SignatureLayout, type SignatureSlot } from "@/lib/letter-signature-layout";
import type { Paper } from "@/lib/document-style";
import { SusunanButton } from "./susunan-button";
import type { ContactOption } from "./recipient-combobox";

type Settings = NonNullable<Awaited<ReturnType<typeof getLetterPageSettingsAction>>>;

export type LetterPageData = {
  typeId: string; letterNumber: string; subject: string; attachmentLabel: string; letterDate: string;
  recipient: string; recipientTitle: string; recipientOrganization: string;
  paperSize: Paper; signatureLayout: SignatureLayout; slots: SignatureSlot[];
};

// Gaya bagian surat di editor: netralkan gaya isi (.doc-body p/table) supaya sama dengan PDF
const PARTS_EDITOR_CSS = `
.doc-body .doc-part { text-align: left; user-select: none; }
.doc-body .doc-part-head { padding-bottom: 20px; }
.doc-body .doc-part p { margin: 0; min-height: 0; white-space: normal; text-align: inherit; }
.doc-body .doc-part table { display: table !important; width: auto; border-collapse: collapse !important; }
.doc-body .doc-part tbody { display: table-row-group !important; max-height: none !important; overflow: visible !important; }
.doc-body .doc-part tr { display: table-row !important; }
.doc-body .doc-part td { border: 0 !important; padding: 0; max-height: none !important; }
.doc-body .kop-text { text-align: center; }
.doc-body .kop-garis { border-bottom: 3px solid #000; margin-top: 4px; }
.doc-body .org-name { font-size: 16pt; text-transform: uppercase; letter-spacing: .5px; margin: 0; }
.doc-body .org-detail { font-size: 10pt; margin-top: 2px; }
`;

const QR_PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="90" height="90"><rect x="1" y="1" width="88" height="88" fill="#f4f4f5" stroke="#d4d4d8"/><text x="45" y="49" font-size="11" text-anchor="middle" fill="#a1a1aa">QR TTD</text></svg>')}`;

export function LetterPageEditor({ slug, content, onChange, data, editable = true, contacts = [] }: {
  contacts?: ContactOption[];
  slug: string;
  content: string;
  onChange: (json: string) => void;
  data?: LetterPageData | null;   // tanpa data = template (isi saja)
  editable?: boolean;
}) {
  const [settings, setSettings] = useState<Settings | null | undefined>(undefined);
  useEffect(() => { getLetterPageSettingsAction(slug).then(setSettings, () => setSettings(null)); }, [slug]);

  const head = useMemo(() => {
    if (!settings) return "";
    // Tanpa gambar kop: kop teks seperti di PDF
    const textKop = settings.headerUrl ? "" : `<div class="kop-text"><p class="org-name"><strong>${escapeHtml(settings.orgName)}</strong></p>
      ${settings.orgAddress ? `<p class="org-detail">${escapeHtml(settings.orgAddress)}</p>` : ""}
      ${settings.orgPhone || settings.orgEmail ? `<p class="org-detail">${[settings.orgPhone, settings.orgEmail].filter(Boolean).map(escapeHtml).join(" | ")}</p>` : ""}
      <div class="kop-garis"></div></div>`;
    if (!data) return textKop;
    const type = settings.types.find((t) => t.id === data.typeId);
    const layout = type?.identitasLayout ?? "layout1";
    return textKop + renderIdentitasSurat({
      identitasLayout: layout,
      dateFormat: type?.dateFormat ?? settings.dateFormat,
      letterNumber: data.letterNumber || null,
      subject: data.subject,
      attachmentLabel: data.attachmentLabel || null,
      showLampiran: type?.showLampiran ?? true,
      letterDate: data.letterDate ? new Date(data.letterDate) : new Date(),
      orgCity: escapeHtml(settings.orgCity),
      letterTypeName: type?.name ?? "",
      hijriOffset: settings.hijriOffset,
    }) + renderTujuanSurat(data.recipient || null, data.recipientTitle || null, data.recipientOrganization || null, layout !== "layout3");
  }, [settings, data]);

  const foot = useMemo(() => {
    if (!settings || !data) return "";
    return renderSignatureBlockHtml(
      data.signatureLayout,
      data.slots.map((s) => ({
        ...s,
        position: s.position && settings.orgName ? `${s.position} ${settings.orgName}` : (s.position ?? ""),
        qrDataUrl: QR_PLACEHOLDER,
      })),
      { showDate: false, dateFormat: settings.dateFormat, hijriOffset: settings.hijriOffset },
    );
  }, [settings, data]);

  if (settings === undefined) return <p className="p-6 text-sm text-muted-foreground">Menyiapkan halaman…</p>;
  if (settings === null) return <p className="p-6 text-sm text-destructive">Pengaturan halaman gagal dimuat. Muat ulang halaman.</p>;

  return (
    <>
      {["Lora", "Philosopher", "Open Sans"].includes(settings.font) && (
        // eslint-disable-next-line @next/next/no-page-custom-font
        <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${settings.font.replace(/ /g, "+")}:ital,wght@0,400;0,700;1,400;1,700&display=swap`} />
      )}
      <DocumentEditor
        content={content}
        tools={(editor) => <SusunanButton editor={editor} slug={slug} contacts={contacts} />}
        onChange={onChange}
        editable={editable}
        paper={settings.paper ?? data?.paperSize ?? "A4"}
        margins={settings.margins}
        font={settings.font}
        header={settings.headerUrl ? { src: settings.headerUrl, gap: settings.headerGap } : null}
        footer={settings.footerUrl ? { src: settings.footerUrl, gap: settings.footerGap } : null}
        before={head}
        after={foot}
        extraCss={LETTER_PARTS_CSS.replace(/^(\s*)\.(?=[a-z])/gm, "$1.doc-body .") + SIGNATURE_CSS.replace(/^(\s*)\.(?=[a-z])/gm, "$1.doc-body .") + PARTS_EDITOR_CSS}
      />
    </>
  );
}
