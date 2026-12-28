// Hitungan surat masuk & keluar — SATU aturan untuk menu Rekap dan Laporan Tahunan.
// docs/rencana-surat-dokumentasi.md § 4.4
export type RecapRow = {
  id: string; parentId: string | null; type: "incoming" | "outgoing"; status: string;
  letterDate: string; number: string | null; subject: string; sender: string; recipient: string;
  contactName: string | null; typeName: string | null; hasFile: boolean; isArchive: boolean;
};
export type InOut = { in: number; out: number };
export type RecapLetter = {
  date: string; type: "incoming" | "outgoing"; number: string; subject: string; party: string;
};

const clean = (v: string) => v.replace(/\s+/g, " ").trim();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/**
 * Draf tidak dihitung. Surat ke banyak penerima (induk + salinan) = SATU surat bila salah satunya sudah
 * bukan draf; lawan komunikasinya setiap penerima yang sudah bukan draf.
 */
export function computeRecap(rows: RecapRow[], start: string, end: string) {
  const families = new Map<string, RecapRow[]>();
  for (const r of rows) {
    const key = r.parentId ?? r.id;
    families.set(key, [...(families.get(key) ?? []), r]);
  }

  const months = new Map<string, InOut>();
  for (let m = start.slice(0, 7); m <= end.slice(0, 7) && months.size < 60;) {
    months.set(m, { in: 0, out: 0 });
    const [y, mo] = m.split("-").map(Number) as [number, number];
    m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  }

  const total: InOut = { in: 0, out: 0 }, drafts: InOut = { in: 0, out: 0 };
  const types = new Map<string, InOut>();
  const parties = new Map<string, InOut & { name: string }>();
  const letters: RecapLetter[] = [];
  let withoutFile = 0, archived = 0;

  for (const [key, family] of families) {
    const head = family.find((r) => r.id === key);
    if (!head || head.letterDate < start || head.letterDate > end) continue;
    const side = head.type === "incoming" ? "in" : "out";
    const issued = family.filter((r) => r.status !== "draft");
    if (!issued.length) { drafts[side]++; continue; }

    total[side]++;
    if (head.isArchive) archived++;
    if (!family.some((r) => r.hasFile)) withoutFile++;
    const month = months.get(head.letterDate.slice(0, 7));
    if (month) month[side]++;
    const typeName = head.typeName ?? "Tanpa jenis";
    const type = types.get(typeName) ?? { in: 0, out: 0 };
    type[side]++;
    types.set(typeName, type);

    const names = new Map<string, string>();
    for (const r of issued) {
      const name = clean(r.contactName || (side === "in" ? r.sender : r.recipient));
      if (name) names.set(name.toLowerCase(), name);
    }
    for (const [k, name] of names) {
      const party = parties.get(k) ?? { name, in: 0, out: 0 };
      party[side]++;
      parties.set(k, party);
    }
    const list = [...names.values()];
    letters.push({
      date: head.letterDate, type: head.type, number: head.number ?? "", subject: head.subject,
      party: list.length > 3 ? `${list.slice(0, 3).join(", ")} dan ${list.length - 3} lainnya` : list.join(", "),
    });
  }

  return {
    total, drafts, withoutFile, archived,
    months: [...months].map(([m, v]) => ({ key: m, label: `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, short: MONTHS[Number(m.slice(5)) - 1]!, ...v })),
    types: [...types].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.in + b.out - (a.in + a.out) || a.name.localeCompare(b.name)),
    parties: [...parties.values()].sort((a, b) => b.in + b.out - (a.in + a.out) || a.name.localeCompare(b.name)),
    letters: letters.sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number)),
  };
}
export type LetterRecap = ReturnType<typeof computeRecap>;

/** Batang masuk vs keluar per bulan. Isinya hanya angka dan nama bulan buatan sendiri (aman disisipkan). */
export function recapChartHtml(recap: LetterRecap, color: string): string {
  const max = Math.max(1, ...recap.months.flatMap((m) => [m.in, m.out]));
  const bar = (n: number, fill: string) =>
    `<div style="display:flex;flex-direction:column;justify-content:flex-end;align-items:center;width:45%;height:100%">
      <span style="font-size:9px;line-height:12px">${n || ""}</span>
      <div style="width:100%;height:${(n / max) * 85}%;background:${fill};border-radius:3px 3px 0 0"></div></div>`;
  const legend = (fill: string, label: string) =>
    `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:10px;height:10px;background:${fill}"></span>${label}</span>`;
  return `<div style="font-size:10px;break-inside:avoid;margin:6px 0 10px">
    <div>${legend(color, "Surat masuk")}${legend("#9ca3af", "Surat keluar")}</div>
    <div style="display:flex;align-items:stretch;gap:6px;height:130px;border-bottom:1px solid #d4d4d4;margin-top:6px">
      ${recap.months.map((m) => `<div style="flex:1;display:flex;justify-content:center;gap:2px">${bar(m.in, color)}${bar(m.out, "#9ca3af")}</div>`).join("")}
    </div>
    <div style="display:flex;gap:6px">${recap.months.map((m) => `<div style="flex:1;text-align:center">${m.short}</div>`).join("")}</div>
  </div>`;
}
