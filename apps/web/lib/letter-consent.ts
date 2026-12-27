// Tempat tanda tangan di isi surat: {{ttd.penerima}} dan {{ttd.pengurus}} (opsional). Semua masukan di-escape.
export const RECIPIENT_MARK = "{{ttd.penerima}}";
export const OFFICER_MARK = "{{ttd.pengurus}}";

export type RecipientSignature = {
  answer: "yes" | "no" | null; name: string; signaturePng: string | null; answeredAt: Date | null; qrDataUrl: string | null;
};

export const SIGNATURE_PNG_RE = /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function recipientSignatureHtml(s: RecipientSignature): string {
  const body = s.answeredAt
    ? `<p><strong>${s.answer === "yes" ? "BERSEDIA" : "TIDAK BERSEDIA"}</strong></p>
       ${s.signaturePng && SIGNATURE_PNG_RE.test(s.signaturePng) ? `<img src="${s.signaturePng}" alt="" style="height:20mm;display:block">` : ""}
       <p><strong>${esc(s.name)}</strong></p>
       <p style="font-size:8pt">Ditandatangani online ${s.answeredAt.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB</p>
       ${s.qrDataUrl ? `<img src="${s.qrDataUrl}" alt="QR" style="width:18mm;height:18mm;display:block">` : ""}`
    : `<div style="height:20mm"></div><p>(${esc(s.name) || "...................................."})</p>`;
  return `<div style="break-inside:avoid;text-align:left">${body}</div>`;
}

/** Ganti paragraf yang berisi penanda dengan `html` (hanya kemunculan pertama; sisanya dibuang). */
export function replaceMark(bodyHtml: string, mark: string, html: string): string {
  const escaped = mark.replace(/[{}.]/g, "\\$&");
  let used = false;
  const once = () => { if (used) return ""; used = true; return html; };
  return bodyHtml
    .replace(new RegExp(`<p[^>]*>(?:\\s|<[^/p][^>]*>)*${escaped}(?:\\s|</[^p][^>]*>|<br[^>]*>)*</p>`, "g"), once)
    .replace(new RegExp(escaped, "g"), once);
}
