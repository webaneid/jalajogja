// Form kesediaan: teks bawaan dan lembar lampiran (dipakai PDF). Semua masukan di-escape di sini.
export type ConsentText = { title: string; statement: string; closing: string };
export type ConsentSheet = ConsentText & {
  answer: "yes" | "no" | null;
  data: { name: string; alumni: string; phone: string; address: string };
  signaturePng: string | null; answeredAt: Date | null; qrDataUrl: string | null;
};

export const DEFAULT_CONSENT: ConsentText = {
  title: "FORM KESEDIAAN",
  statement: "Dengan ini saya menyatakan dengan sebenar-benarnya, tanpa paksaan dari pihak mana pun, bersedia dan berkomitmen menjalankan amanah yang disebutkan dalam surat ini dengan niat baik, ikhlas, dan penuh tanggung jawab.",
  closing: "Demikian pernyataan ini saya buat, semoga menjadi amal saleh. Amin.",
};

export const SIGNATURE_PNG_RE = /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lines = (s: string) => esc(s).replace(/\n/g, "<br>");

export function consentSheetHtml(s: ConsentSheet): string {
  const rows = [["Nama", s.data.name], ["Alumni tahun", s.data.alumni], ["No. HP / WA", s.data.phone], ["Alamat", s.data.address]]
    .map(([k, v]) => `<tr><td style="width:40mm;font-weight:bold">${k}</td><td style="width:4mm">:</td><td>${lines(v)}</td></tr>`).join("");
  const verdict = s.answer === "yes" ? "BERSEDIA" : s.answer === "no" ? "TIDAK BERSEDIA" : "BERSEDIA / TIDAK BERSEDIA *)";
  const sign = s.answeredAt
    ? `${s.signaturePng && SIGNATURE_PNG_RE.test(s.signaturePng) ? `<img src="${s.signaturePng}" alt="" style="height:22mm;display:block">` : ""}
       <p><strong>${esc(s.data.name)}</strong></p>
       <p style="font-size:9pt">Ditandatangani online ${s.answeredAt.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB</p>
       ${s.qrDataUrl ? `<img src="${s.qrDataUrl}" alt="QR" style="width:20mm;height:20mm">` : ""}`
    : `<div style="height:22mm"></div><p>(....................................)</p>`;
  return `<div style="break-before:page;line-height:1.5">
    <h2 style="text-align:center;font-size:13pt;margin:0 0 16px">${lines(s.title)}</h2>
    <p>Saya yang bertanda tangan di bawah ini:</p>
    <table style="border-collapse:collapse;margin:8px 0 12px">${rows}</table>
    <p style="text-align:justify">${lines(s.statement)}</p>
    <p style="margin:12px 0;font-weight:bold">Jawaban: ${verdict}</p>
    <p style="text-align:justify">${lines(s.closing)}</p>
    <div style="margin-top:24px"><p>Hormat saya,</p>${sign}</div>
  </div>`;
}
