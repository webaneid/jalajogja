// HTML cetak program kerja (A4 melintang). Semua isian di-escape.
import { fontFaceCss, fontStack, type FontPair } from "@/lib/fonts";
import { PROGRAMS } from "@/lib/activities";
import { BUDGET_SOURCES, budgetTotal, rupiah, scheduleLabel, STATE_LABEL, STATUS_LABEL, type ProgramState } from "@/lib/work-program";

export type PrintRow = {
  divisionName: string; program: number; title: string; objective: string; target: string; audience: string;
  startMonth: string; endMonth: string; timeNote: string | null; frequency: number; location: string | null;
  picName: string | null; picText: string | null; budget: Record<string, number>; notes: string | null;
  status: keyof typeof STATUS_LABEL; state: ProgramState | null; done: number; achieved: number; spent: number;
  lastNote: { date: string; note: string; followUp: string | null } | null;
};

const e = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "UTC" });
const money = (n: number | undefined) => (n ? e(rupiah(n)) : "-");

export function buildWorkProgramHtml({ kind, orgName, termName, filterText, rows, fonts }: {
  kind: "matriks" | "evaluasi"; orgName: string; termName: string; filterText: string; rows: PrintRow[]; fonts: FontPair;
}) {
  const evaluation = kind === "evaluasi";
  const head = evaluation
    ? `<tr><th>No</th><th>Kegiatan</th><th>Target</th><th>Jadwal</th><th>Keadaan</th><th>Terlaksana</th><th>Anggaran</th><th>Realisasi</th><th>Catatan rapat terakhir</th><th>Tindak lanjut</th></tr>`
    : `<tr><th rowspan="2">No</th><th rowspan="2">Kegiatan</th><th rowspan="2">Tujuan</th><th rowspan="2">Target Riil</th><th colspan="2">Pelaksanaan</th><th rowspan="2">Peserta</th><th rowspan="2">Penanggung Jawab</th><th colspan="${BUDGET_SOURCES.length + 1}">Anggaran</th><th rowspan="2">Keterangan</th></tr>
       <tr><th>Waktu</th><th>Tempat</th>${BUDGET_SOURCES.map((s) => `<th>${e(s.label)}</th>`).join("")}<th>Jumlah</th></tr>`;
  const columns = evaluation ? 10 : 10 + BUDGET_SOURCES.length;

  const divisions = [...new Set(rows.map((r) => r.divisionName))].sort();
  let no = 0;
  const body = divisions.map((d) => {
    const list = rows.filter((r) => r.divisionName === d).sort((a, b) => a.program - b.program || a.startMonth.localeCompare(b.startMonth));
    return `<tr class="group"><td colspan="${columns}">${e(d)}</td></tr>` + list.map((r) => {
      const time = `${e(scheduleLabel(r.startMonth, r.endMonth))}${r.frequency > 1 ? `<br>${r.frequency} kali` : ""}${r.timeNote ? `<br>${e(r.timeNote)}` : ""}`;
      const title = `<b>${e(r.title)}</b><br><small>Program ${e(PROGRAMS.find((p) => p.id === r.program)?.roman)}</small>`;
      no += 1;
      return evaluation
        ? `<tr><td>${no}</td><td>${title}</td><td>${e(r.target)}</td><td>${time}</td><td>${e(r.state ? STATE_LABEL[r.state] : STATUS_LABEL[r.status])}</td><td>${r.done} dari ${r.frequency}${r.done ? `<br><small>${r.achieved} mencapai target</small>` : ""}</td><td class="n">${money(budgetTotal(r.budget))}</td><td class="n">${money(r.spent)}</td><td>${r.lastNote ? `<small>${e(day(r.lastNote.date))}</small><br>${e(r.lastNote.note)}` : ""}</td><td>${e(r.lastNote?.followUp)}</td></tr>`
        : `<tr><td>${no}</td><td>${title}</td><td>${e(r.objective)}</td><td>${e(r.target)}</td><td>${time}</td><td>${e(r.location)}</td><td>${e(r.audience)}</td><td>${e([r.picName, r.picText].filter(Boolean).join(" · "))}</td>${BUDGET_SOURCES.map((s) => `<td class="n">${money(r.budget[s.key])}</td>`).join("")}<td class="n">${money(budgetTotal(r.budget))}</td><td>${e(r.notes)}${r.status !== "approved" ? `<br><i>${e(STATUS_LABEL[r.status])}</i>` : ""}</td></tr>`;
    }).join("");
  }).join("");

  const total = rows.reduce((s, r) => s + budgetTotal(r.budget), 0);
  const spent = rows.reduce((s, r) => s + r.spent, 0);

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>
    @page { margin: 12mm 10mm; }
    * { box-sizing: border-box; }
    ${fontFaceCss([fonts.heading, fonts.body])}
    body { font-family: ${fontStack(fonts.body)}; font-size: 8pt; color: #111; margin: 0; }
    h1 { font-family: ${fontStack(fonts.heading)}; font-size: 13pt; margin: 0; text-align: center; }
    p.sub { text-align: center; margin: 2px 0 10px; font-size: 9pt; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td { border: 1px solid #555; padding: 3px 4px; vertical-align: top; white-space: pre-line; overflow-wrap: anywhere; }
    th { background: #e8e8e8; text-align: center; }
    tr.group td { background: #f4f4f4; font-weight: bold; }
    td.n { text-align: right; }
    .total { margin-top: 6px; font-weight: bold; }
  </style></head><body>
    <h1>${evaluation ? "EVALUASI PROGRAM KERJA" : "PROGRAM KERJA"}<br>${e(orgName.toUpperCase())}</h1>
    <p class="sub">${e(termName)}${filterText ? ` · ${e(filterText)}` : ""}</p>
    ${rows.length ? `<table><thead>${head}</thead><tbody>${body}</tbody></table>
    <div class="total">${rows.length} program · rencana anggaran ${e(rupiah(total))}${evaluation ? ` · realisasi ${e(rupiah(spent))}` : ""}</div>` : "<p>Belum ada program kerja.</p>"}
  </body></html>`;
}
