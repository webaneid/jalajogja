// Susunan notulen sebagai dokumen editor: SATU sumber untuk pratinjau dan PDF. Aman dipakai di client.
import type { MinutesAgenda, MinutesAttendee } from "@jalajogja/db";
import { ATTENDANCE_OPTIONS, blocks, type Node } from "@/lib/minutes";
import { escapeHtml } from "@/lib/letter-parts";
import { renderSignatureBlockHtml, type SignatureSlot } from "@/lib/letter-signature-layout";

/** Gaya notulen (tabel seperti Laporan Tahunan), dipakai pratinjau (.doc-body) dan PDF (.body-notulen). */
export const minutesBodyCss = (scope: string, color: string) => `
  ${scope} table { margin: 2mm 0 3mm; }
  ${scope} table th, ${scope} table td { border: solid #555 !important; border-width: 0 1px 1px 0 !important; padding: 1.2mm 1.5mm; vertical-align: top; overflow-wrap: anywhere; }
  ${scope} table th:first-child, ${scope} table td:first-child { border-left-width: 1px !important; }
  ${scope} table tr:first-child > th, ${scope} table tr:first-child > td { border-top-width: 1px !important; }
  ${scope} table th { background: ${color}; }
  ${scope} table tr:nth-child(even) td { background: #f1f4f8; }
  ${scope} table tr { break-inside: avoid; }
  ${scope} th p, ${scope} td p, ${scope} th li, ${scope} td li { margin: 0; min-height: 0; font-size: 9pt; line-height: 1.3; text-align: left; }
  ${scope} th p, ${scope} th strong { color: #fff; }
  ${scope} h3, ${scope} p:has(> strong:only-child) { break-after: avoid; }
`;

export type MinutesView = {
  title: string; meetingType: string; meetingDate: string; startTime: string | null; endTime: string | null;
  location: string | null; audience: string | null; leaderName: string; leaderPosition: string; notulisName: string;
  attendees: MinutesAttendee[]; agendas: MinutesAgenda[]; nextMeeting: string | null;
  docFonts?: unknown;
};

const text = (value: string, bold = false): Node[] =>
  value ? [{ type: "text", text: value, ...(bold ? { marks: [{ type: "bold" }] } : {}) }] : [];
const paragraph = (value: string, opts: { bold?: boolean; align?: string } = {}): Node => ({
  type: "paragraph", ...(opts.align ? { attrs: { textAlign: opts.align } } : {}), content: text(value, opts.bold),
});
const heading = (value: string, level: number, align?: string): Node => ({
  type: "heading", attrs: { level, ...(align ? { textAlign: align } : {}) }, content: text(value),
});
// columnSize = lebar kolom dalam persen; dibaca editor pratinjau dan PDF (notulenBodyHtml)
const table = (head: string[], columnSize: string, rows: string[][]): Node => ({
  type: "table", attrs: { columnSize },
  content: [head, ...rows].map((cells, i) => ({
    type: "tableRow",
    content: cells.map((c) => ({ type: i === 0 ? "tableHeader" : "tableCell", content: [paragraph(c, { bold: i === 0 })] })),
  })),
});
const fields = (rows: [string, string][]): Node => ({
  type: "fieldList", attrs: { width: 35 },
  content: rows.filter(([, v]) => v).map(([label, value]) => ({
    type: "fieldRow", content: [{ type: "fieldLabel", content: text(label) }, { type: "fieldValue", content: text(value) }],
  })),
});

const date = (v: string, weekday = true) => new Date(`${v}T00:00:00Z`)
  .toLocaleDateString("id-ID", { ...(weekday ? { weekday: "long" as const } : {}), day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function minutesDoc(m: MinutesView, orgName: string): string {
  const time = m.startTime ? `${m.startTime} – ${m.endTime ?? "selesai"}` : "";
  const content: Node[] = [
    heading("NOTULEN RAPAT", 2, "center"),
    heading(orgName.toUpperCase(), 3, "center"),
    fields([
      ["Perihal", m.title], ["Jenis rapat", m.meetingType], ["Hari, tanggal", date(m.meetingDate)], ["Pukul", time],
      ["Tempat", m.location ?? ""], ["Pimpinan rapat", `${m.leaderName} (${m.leaderPosition})`], ["Notulis", m.notulisName],
      ["Peserta", m.audience ?? ""],
    ]),
    heading("Daftar Hadir", 3),
    table(["No", "Nama", "Jabatan / Instansi", "Kehadiran"], "7,31,44,18", m.attendees.map((a, i) =>
      [String(i + 1), a.name, a.note, ATTENDANCE_OPTIONS.find((o) => o.value === a.status)!.label])),
    heading("Pembahasan Rapat", 3),
  ];
  m.agendas.forEach((a, i) => {
    content.push(heading(`${i + 1}. ${a.title}`, 3));
    const discussion = blocks(a.discussion), decisions = blocks(a.decisions);
    if (discussion.length) content.push(paragraph("Pembahasan", { bold: true }), ...discussion);
    if (decisions.length) content.push(paragraph("Keputusan", { bold: true }), ...decisions);
    if (a.tasks.length) {
      content.push(paragraph("Tugas", { bold: true }), table(["No", "Tugas", "Penanggung Jawab", "Tenggat"], "7,47,27,19",
        a.tasks.map((t, n) => [String(n + 1), t.task, t.pic || "-", t.due ? date(t.due, false) : "-"])));
    }
  });
  if (m.nextMeeting) content.push(fields([["Rapat berikutnya", m.nextMeeting]]));
  return JSON.stringify({ type: "doc", content });
}

export type MinutesSignatures = Partial<Record<"leader" | "notulis", { qrDataUrl: string; verifyUrl: string; signedAt: Date }>>;

/** Kolom tanda tangan (blok TTD surat). QR muncul setelah ditandatangani. */
export function minutesSignatureHtml(m: MinutesView, signed: MinutesSignatures = {}): string {
  const slot = (order: number, position: string, officerName: string, s: MinutesSignatures["leader"]) => ({
    id: null, order, section: "main" as const, officerId: null, officerName, position, division: null,
    role: "signer" as const, signedAt: s?.signedAt ?? null, qrDataUrl: s?.qrDataUrl ?? null, verifyUrl: s?.verifyUrl ?? null, signingToken: null,
  } satisfies SignatureSlot);
  return renderSignatureBlockHtml("double",
    [slot(1, "Pimpinan Rapat", m.leaderName, signed.leader), slot(2, "Notulis", m.notulisName, signed.notulis)],
    { showDate: false, dateFormat: "masehi", hijriOffset: 0 });
}

/** Kop teks bila pengaturan Surat tidak punya gambar kop. */
export const textKopHtml = (o: { name: string; address: string; phone: string; email: string }) =>
  `<div class="kop-text"><p class="org-name"><strong>${escapeHtml(o.name)}</strong></p>
    ${o.address ? `<p class="org-detail">${escapeHtml(o.address)}</p>` : ""}
    ${o.phone || o.email ? `<p class="org-detail">${[o.phone, o.email].filter(Boolean).map(escapeHtml).join(" | ")}</p>` : ""}
    <div class="kop-garis"></div></div>`;
