// Gambaran anggota untuk Laporan Tahunan: hitungan + diagram HTML. Satu sumber untuk layar dan PDF.
import { escapeHtml } from "@/lib/letter-parts";
import { BUSINESS_REVENUE_ENUM, REVENUE_COMBOBOX_OPTIONS } from "@/lib/business-form-options";
import { BUSINESS_SECTOR_ENUM, normalizeBusinessSector } from "@/lib/business-sectors";

export type StatMember = { id: string; number: string | null; joinedAt: string | null; createdAt: Date; gender: string | null; province: string | null; graduationYear: number | null };
export type StatBusiness = { memberId: string; sector: string | null; fields: string[]; revenue: string | null };

/** Tahun bergabung: dibaca dari nomor anggota forum (mis. 2017.00002); tanpa itu dari tanggal gabung/data. */
export function joinYear(m: Pick<StatMember, "number" | "joinedAt" | "createdAt">, limit: number): number {
  const n = m.number?.trim() ?? "";
  const valid = (y: number) => y >= 1990 && y <= limit + 1;
  const month = /^(?:0[1-9]|1[0-2])((?:19|20)\d{2})\./.exec(n);          // BBTTTT.urut
  if (month && valid(Number(month[1]))) return Number(month[1]);
  const lead = /^((?:19|20)\d{2})(?:\.|\d{13}$)/.exec(n);                 // TTTT.urut / TTTT+tgl lahir+urut
  if (lead && valid(Number(lead[1]))) return Number(lead[1]);
  const short = /^(\d{2})\d{2}\./.exec(n);                                // TT+angkatan.urut
  if (short && valid(2000 + Number(short[1]))) return 2000 + Number(short[1]);
  return Number((m.joinedAt ?? m.createdAt.toISOString()).slice(0, 4));
}

type Row = { label: string; n: number };
const rows = (map: Map<string, number>): Row[] => [...map].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, "id"));
const add = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);

export function memberStats(all: StatMember[], businesses: StatBusiness[], year: number) {
  const list = all.map((m) => ({ ...m, joined: joinYear(m, year) })).filter((m) => m.joined <= year);
  const ids = new Set(list.map((m) => m.id));

  const perYear = new Map<number, number>();
  for (const m of list) perYear.set(m.joined, (perYear.get(m.joined) ?? 0) + 1);
  const first = Math.min(year, ...perYear.keys());
  let total = 0;
  const growth = Array.from({ length: year - first + 1 }, (_, i) => {
    const y = first + i, fresh = perYear.get(y) ?? 0, before = total;
    total += fresh;
    return { year: y, fresh, total, rise: before ? (fresh / before) * 100 : null };
  });

  // Satu anggota bisa punya beberapa usaha: dihitung sekali per sektor/bidang; omzet = yang tertinggi.
  const sectors = new Map<string, Set<string>>(), fields = new Map<string, Set<string>>(), revenue = new Map<string, number>();
  const hasBusiness = new Set<string>(), hasSector = new Set<string>(), hasField = new Set<string>();
  const put = (map: Map<string, Set<string>>, key: string, id: string) => map.set(key, (map.get(key) ?? new Set()).add(id));
  for (const b of businesses) {
    if (!ids.has(b.memberId)) continue;
    hasBusiness.add(b.memberId);
    const sector = normalizeBusinessSector(b.sector);
    if (sector) { put(sectors, sector, b.memberId); hasSector.add(b.memberId); }
    for (const f of b.fields) if (f.trim()) { put(fields, f.trim(), b.memberId); hasField.add(b.memberId); }
    const rank = (BUSINESS_REVENUE_ENUM as readonly string[]).indexOf(b.revenue ?? "");
    if (rank > (revenue.get(b.memberId) ?? -1)) revenue.set(b.memberId, rank);
  }
  const sized = (map: Map<string, Set<string>>) => rows(new Map([...map].map(([k, v]) => [k, v.size])));

  const gender = new Map<string, number>(), province = new Map<string, number>(), graduation = new Map<number, number>();
  let noGender = 0, noProvince = 0;
  for (const m of list) {
    if (m.gender === "male") add(gender, "Laki-laki"); else if (m.gender === "female") add(gender, "Perempuan"); else noGender++;
    if (m.province) add(province, m.province); else noProvince++;
    if (m.graduationYear) graduation.set(m.graduationYear, (graduation.get(m.graduationYear) ?? 0) + 1);
  }

  const allFields = sized(fields);
  const rest = allFields.slice(12);
  return {
    year, total: list.length, fresh: perYear.get(year) ?? 0, growth,
    business: hasBusiness.size,
    sectors: sized(sectors), sectorBase: hasSector.size, sectorCount: BUSINESS_SECTOR_ENUM.length,
    fields: allFields.slice(0, 12), fieldRest: rest.length, fieldBase: hasField.size,
    revenue: BUSINESS_REVENUE_ENUM.map((v, i) => ({ label: REVENUE_COMBOBOX_OPTIONS[i]!.label, n: [...revenue.values()].filter((r) => r === i).length })),
    revenueBase: [...revenue.values()].filter((r) => r >= 0).length,
    gender: rows(gender), noGender,
    provinces: rows(province), noProvince,
    graduation: [...graduation].map(([y, n]) => ({ year: y, n })).sort((a, b) => a.year - b.year),
  };
}
export type MemberStats = ReturnType<typeof memberStats>;

const num = (n: number) => n.toLocaleString("id-ID");
export const percent = (n: number, base: number) => `${(base ? (n / base) * 100 : 0).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;

function bars(list: Row[], base: number) {
  const max = Math.max(1, ...list.map((r) => r.n));
  return list.map((r) => `<div class="mc-row"><span class="mc-label">${escapeHtml(r.label)}</span>
    <span class="mc-track">${r.n ? `<span class="mc-bar" style="width:${Math.max(1, (r.n / max) * 100)}%"></span>` : ""}</span>
    <span class="mc-value"><b>${percent(r.n, base)}</b> · ${num(r.n)}</span></div>`).join("");
}

const block = (title: string, note: string, body: string) =>
  `<div class="mc-block"><h4>${escapeHtml(title)}</h4>${note ? `<p class="mc-note">${escapeHtml(note)}</p>` : ""}${body}</div>`;
const empty = `<p class="mc-note">Belum ada data.</p>`;

export function memberChartsHtml(s: MemberStats): string {
  if (!s.total) return empty;
  const max = Math.max(1, ...s.growth.map((g) => g.total));
  const growth = `<div class="mc-cols">${s.growth.map((g) => `<div class="mc-col">
    <span class="mc-top">${num(g.total)}</span>
    <span class="mc-column" style="height:${Math.max(0.5, (g.total / max) * 32)}mm"></span>
    <span class="mc-year">${g.year}</span>
    <span class="mc-rise">+${num(g.fresh)}${g.rise === null || !g.fresh ? "" : `<br>${g.rise.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`}</span></div>`).join("")}</div>`;
  const known = (n: number) => `Persentase dari ${num(n)} anggota yang mengisi data ini (${percent(n, s.total)} dari ${num(s.total)} anggota).`;

  return `<div class="mc">
    <div class="mc-tiles">
      <div><b>${num(s.total)}</b><span>Anggota aktif</span></div>
      <div><b>${num(s.fresh)}</b><span>Anggota baru ${s.year} (${percent(s.fresh, s.total)})</span></div>
      <div><b>${percent(s.business, s.total)}</b><span>Punya data usaha (${num(s.business)} orang)</span></div>
      <div><b>${s.provinces.length}</b><span>Provinsi terjangkau</span></div>
    </div>
    ${block("Pertumbuhan anggota per tahun", "Angka atas: jumlah anggota. Di bawah tahun: anggota baru dan persentase kenaikan.", growth)}
    ${block("Jenis kelamin", "", bars([...s.gender, ...(s.noGender ? [{ label: "Belum diisi", n: s.noGender }] : [])], s.total))}
    ${block("Sektor usaha", s.sectorBase ? `${known(s.sectorBase)} Satu anggota bisa punya lebih dari satu sektor.` : "", s.sectorBase ? bars(s.sectors, s.sectorBase) : empty)}
    ${block("Bidang usaha", s.fieldBase ? `${known(s.fieldBase)}${s.fieldRest ? ` Ditampilkan 12 terbanyak; ${s.fieldRest} bidang lain tidak dirinci.` : ""}` : "", s.fieldBase ? bars(s.fields, s.fieldBase) : empty)}
    ${block("Omzet usaha per tahun", s.revenueBase ? known(s.revenueBase) : "", s.revenueBase ? bars(s.revenue, s.revenueBase) : empty)}
    ${block("Sebaran provinsi", `Domisili anggota di ${s.provinces.length} provinsi.`, bars([...s.provinces, ...(s.noProvince ? [{ label: "Belum diisi", n: s.noProvince }] : [])], s.total))}
  </div>`;
}

export const memberChartsCss = (color: string) => `
.mc { font-family: Inter, Arial, sans-serif; font-size: 9pt; line-height: 1.35; color: #111; text-align: left; }
.mc h4 { font-size: 10.5pt; font-weight: 700; margin: 0 0 1mm; }
.mc p.mc-note { color: #555; font-size: 8.5pt; margin: 0 0 2mm; text-align: left; }
.mc-block { margin-top: 6mm; }
.mc-block h4, .mc-note { break-after: avoid; }
.mc-tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5mm; }
.mc-tiles > div { border: 1px solid #ddd; border-top: 3px solid ${color}; border-radius: 2mm; padding: 3mm; }
.mc-tiles b { display: block; font-size: 18pt; line-height: 1.15; }
.mc-tiles span { color: #555; font-size: 8.5pt; }
.mc-row { display: flex; align-items: center; gap: 2.5mm; margin-bottom: 1.2mm; break-inside: avoid; }
.mc-label { width: 34%; flex: none; }
.mc-track { flex: 1; height: 3.8mm; }
.mc-bar { display: block; height: 100%; background: ${color}; border-radius: 0 1mm 1mm 0; }
.mc-value { width: 27mm; flex: none; white-space: nowrap; }
.mc-cols { display: flex; align-items: flex-end; gap: 1.5mm; break-inside: avoid; }
.mc-col { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; text-align: center; }
.mc-top { font-weight: 700; }
.mc-column { width: 100%; max-width: 12mm; background: ${color}; border-radius: 1mm 1mm 0 0; }
.mc-year { border-top: 1px solid #ccc; width: 100%; padding-top: .5mm; font-weight: 600; }
.mc-rise { color: #555; font-size: 7.5pt; min-height: 7mm; }
`;
