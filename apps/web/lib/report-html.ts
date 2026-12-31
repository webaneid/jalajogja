// HTML Laporan Tahunan untuk dirender menjadi PDF. Susunan mengikuti contoh format pedoman PP IKPM, ditambah
// halaman "Sekilas" (infografis) dan lampiran foto. Semua isian di-escape. docs/rencana-laporan-tahunan.md
import { escapeHtml, renderTextKop } from "@/lib/letter-parts";
import { renderBody } from "@/lib/letter-render";
import { documentBodyCss, PAPERS } from "@/lib/document-style";
import { pageSettings } from "@/lib/page-settings";
import { memberChartsCss, memberChartsHtml } from "@/lib/member-stats";
import { recapChartHtml } from "@/lib/letter-recap";
import { galleryCss, galleryHtml } from "@/lib/report-gallery";
import { COVER_TEXT_KEYS, coverCss, coverHtml, isCoverDesign, type CoverProps } from "@/lib/report-cover";
import { isRichDoc } from "@/lib/rich-text";
import { safeHexColor, safeImageUrl } from "@/lib/letter-safety";
import { PROGRAMS } from "@/lib/activities";
import { ADMIN_ROWS, FINANCE_ROWS, MEMBER_ROWS, rupiah } from "@/lib/report-fields";
import { categoriesOf, monthLabel, monthlyRecap, totalOf } from "@/lib/report-finance";
import type { ReportData } from "@/lib/report-data.server";

type Params = {
  year: number;
  data: ReportData;
  photos: Map<string, string>;      // media id → URL
  logoUrl: string | null;
  cover: { photo: string | null; custom: string | null };   // data URL resolusi cetak
  showLetterList: boolean;          // nama lawan surat + daftar surat (izin melihat semua surat)
  /** Diisi saat laporan difinalkan */
  signers?: Record<"ketua" | "sekretaris", { name: string; position: string }>;
};

const e = (v: unknown) => escapeHtml(String(v ?? ""));
const paragraphs = (v: string) => v.split(/\n{2,}/).filter((p) => p.trim())
  .map((p) => `<p>${e(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
/** Isian editor (JSON Tiptap) atau teks biasa → HTML dengan gaya isi Surat. */
const rich = (v: string) => `<div class="rich">${(isRichDoc(v) ? renderBody(v, { document: true }) : paragraphs(v))
  .replace(/(?:<p[^>]*>(?:<br>)?<\/p>\s*)+$/, "")}</div>`;
const day = (d: string) => d
  ? new Date(`${d}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";

type Activity = ReportData["activities"][number];
const when = (a: Activity) =>
  `${day(a.startDate)}${a.endDate && a.endDate !== a.startDate ? ` – ${day(a.endDate)}` : ""}${a.location ? `, ${a.location}` : ""}`;

function table(head: string[], rows: string[][], widths: number[] = []) {
  return `<table class="data">
    ${widths.length ? `<colgroup>${widths.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>` : ""}
    <thead><tr>${head.map((h) => `<th>${e(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody>
  </table>`;
}

/** Susunan kepengurusan: baris judul per divisi (satu tbody, supaya judul tidak terpisah dari isinya). */
function boardTable(officers: { position: string; name: string; division: string }[]) {
  const groups: { division: string; rows: string[] }[] = [];
  officers.forEach((o, i) => {
    if (groups.at(-1)?.division !== o.division || !groups.length) groups.push({ division: o.division, rows: [] });
    groups.at(-1)!.rows.push(`<tr><td>${i + 1}</td><td>${e(o.position)}</td><td>${e(o.name)}</td></tr>`);
  });
  return `<table class="data">
    <colgroup><col style="width:7%"><col style="width:38%"><col style="width:55%"></colgroup>
    <thead><tr><th>No</th><th>Jabatan</th><th>Nama</th></tr></thead>
    ${groups.map((g) => `<tbody class="group">${g.division ? `<tr class="group-title"><td colspan="3">${e(g.division)}</td></tr>` : ""}${g.rows.join("")}</tbody>`).join("")}
  </table>`;
}

/** "Foto 01" = kartu nomor 01 di lampiran. */
const docCell = (a: Activity, no: Map<string, number>) => {
  const parts = [no.has(a.id) ? `Foto ${String(no.get(a.id)).padStart(2, "0")}` : "", a.docUrl ? `<a href="${e(a.docUrl)}">Tautan</a>` : ""].filter(Boolean);
  return parts.join("<br>") || "-";
};
const count = (a: Activity) => (a.participants === null ? "-" : `${a.participants.toLocaleString("id-ID")} orang`);

function programTable(program: number, items: Activity[], no: Map<string, number>) {
  const n = (i: number) => String(i + 1);
  if (program === 3) return table(
    ["No", "Nama Kegiatan", "Waktu dan Tempat", "Bentuk Bantuan", "Penerima", "Jumlah", "Sumber Dana", "Dok."],
    items.map((a, i) => [n(i), e(a.title), e(when(a)), e(a.detail.aidForm || "-"), e(a.audience || "-"), e(count(a)), e(a.detail.funding || "-"), docCell(a, no)]),
    [5, 17, 17, 14, 14, 10, 13, 10]);
  if (program === 4) return table(
    ["No", "Bentuk Kontribusi", "Waktu", "Penerima", "Bentuk Dukungan", "Nilai", "Capaian", "Dok."],
    items.map((a, i) => [n(i),
      `${e(a.title)}${a.detail.contribution ? `<br><i>${e(a.detail.contribution)}</i>` : ""}`,
      e(when(a)), e(a.audience || "-"), e(a.detail.support || "-"),
      a.detail.value ? e(rupiah(Number(a.detail.value))) : "-", rich(a.result || "-"), docCell(a, no)]),
    [5, 17, 14, 16, 13, 13, 14, 8]);
  if (program === 5) return table(
    ["No", "Bidang", "Bentuk Kegiatan", "Sasaran", "Waktu dan Tempat", "Capaian", "Dok."],
    items.map((a, i) => [n(i), e(a.detail.sector || "-"), e(a.title), e(a.audience || "-"), e(when(a)), rich(a.result || "-"), docCell(a, no)]),
    [5, 15, 20, 14, 18, 19, 9]);
  const extra = program === 2;
  return table(
    ["No", "Nama Kegiatan", "Waktu dan Tempat", ...(extra ? ["Bidang Pembinaan"] : []), "Peserta", "Jumlah Peserta", "Capaian", "Dok."],
    items.map((a, i) => [n(i), e(a.title), e(when(a)), ...(extra ? [e(a.detail.field || "-")] : []), e(a.audience || "-"), e(count(a)), rich(a.result || "-"), docCell(a, no)]),
    extra ? [5, 18, 17, 13, 13, 10, 16, 8] : [5, 22, 19, 15, 11, 20, 8]);
}

/** Batang mendatar satu warna, angka ditulis di ujung. */
function bars(rows: { label: string; value: number; text: string }[]) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return `<div class="bars">${rows.map((r) => `
    <div class="bar-row"><span class="bar-label">${e(r.label)}</span>
      <span class="bar-track">${r.value ? `<span class="bar" style="width:${Math.max(1.5, (r.value / max) * 100)}%"></span>` : ""}</span>
      <span class="bar-value">${e(r.text)}</span></div>`).join("")}</div>`;
}

/** Sebaran anggota per tahun lulus sebagai garis (bentuknya seperti rekaman detak). */
function graduationChart(points: { year: number; n: number }[], color: string) {
  if (points.length < 2) return "";
  const first = points[0]!.year, last = points[points.length - 1]!.year;
  const byYear = new Map(points.map((p) => [p.year, p.n]));
  const max = Math.max(...points.map((p) => p.n));
  const W = 700, H = 190, L = 20, R = 20, T = 22, B = 24;
  const x = (y: number) => L + ((y - first) / Math.max(1, last - first)) * (W - L - R);
  const y = (n: number) => T + (1 - n / max) * (H - T - B);
  const series = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const line = series.map((yr) => `${x(yr).toFixed(1)},${y(byYear.get(yr) ?? 0).toFixed(1)}`).join(" ");
  const peak = points.reduce((a, b) => (b.n > a.n ? b : a));
  const step = Math.max(1, Math.ceil((last - first) / 10));
  const ticks = series.filter((yr) => (yr - first) % step === 0);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%">
    <line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#d4d4d4"/>
    <polygon points="${x(first)},${y(0)} ${line} ${x(last)},${y(0)}" fill="${color}" opacity="0.12"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="${x(peak.year)}" cy="${y(peak.n)}" r="4" fill="${color}" stroke="#fff" stroke-width="2"/>
    <text x="${Math.min(W - 80, Math.max(80, x(peak.year)))}" y="${y(peak.n) - 9}" text-anchor="middle" class="ax strong">Angkatan ${peak.year}: ${peak.n} orang</text>
    ${ticks.map((yr) => `<text x="${x(yr)}" y="${H - 6}" text-anchor="middle" class="ax">${yr}</text>`).join("")}
  </svg>`;
}

/** Teks aman untuk CSS content: di dalam <style>, jadi karakter pemutus ditulis sebagai kode CSS. */
const cssString = (t: string) => t.replace(/[\\"<>&\r\n\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);

// Penanda di dokumen beku. Teks isian selalu di-escape, jadi tidak bisa memalsukan komentar ini.
export const LETTERS_START = "<!--surat-->", LETTERS_END = "<!--/surat-->";
export const signatureSlot = (role: "ketua" | "sekretaris") => `<!--ttd:${role}-->`;

export function buildReportHtml({ year, data, photos, logoUrl, cover: coverImages, showLetterList, signers }: Params): string {
  const color = safeHexColor(typeof data.settings.display["primary_color"] === "string" ? data.settings.display["primary_color"] : "#166534");
  const v = data.value;
  const logo = safeImageUrl(logoUrl);
  const page = pageSettings(data.settings.general);
  const { top, right, bottom, left } = page.margins;
  const size = PAPERS[page.paper];
  const headerImage = page.headerUrl;
  const name = v("identity.name");
  const place = v("cover.place");
  const date = day(v("cover.date"));
  const kegiatan = data.activities.filter((a) => a.kind === "kegiatan");
  const meetings = data.activities.filter((a) => a.kind === "rapat");
  const done = PROGRAMS.filter((p) => kegiatan.some((a) => a.program === p.id)).length;

  const contact = data.settings.contact;
  const kop = headerImage
    ? `<img class="kop-img" src="${headerImage}" alt="">`
    : renderTextKop(name, v("identity.address"), v("identity.contact"), String(contact["contact_email"] ?? ""));

  const chosen = data.cover;
  const cover = coverHtml({
    design: chosen && isCoverDesign(chosen.design) ? chosen.design : "1",
    logo, photo: coverImages.photo, custom: coverImages.custom, focus: chosen?.focus ?? 50,
    text: Object.fromEntries(COVER_TEXT_KEYS.map((k) => [k, v(k)])) as CoverProps["text"],
  });

  const fin = data.finance;
  const glance = `<section class="glance">
    <h2>Sekilas Tahun ${year}</h2>
    <div class="tiles">
      ${[[v("member.aktif"), "Anggota aktif"], [kegiatan.length, "Kegiatan"], [meetings.length, "Rapat dan pertemuan"], [`${done}/5`, "Program Pokok terlaksana"]]
        .map(([n, l]) => `<div class="tile"><b>${e(n)}</b><span>${e(l)}</span></div>`).join("")}
    </div>
    <h3>Kegiatan per Program Pokok</h3>
    ${bars(PROGRAMS.map((p) => {
      const n = kegiatan.filter((a) => a.program === p.id).length;
      return { label: `${p.roman}. ${p.name}`, value: n, text: n ? String(n) : "Belum terlaksana" };
    }))}
    ${data.stats.graduation.length > 1 ? `<h3>Sebaran anggota menurut tahun lulus</h3>${graduationChart(data.stats.graduation, color)}` : ""}
    ${fin.filled ? `<h3>Keuangan</h3>${bars([
      { label: "Pemasukan", value: fin.income, text: rupiah(fin.income) },
      { label: "Pengeluaran", value: fin.expense, text: rupiah(fin.expense) },
      { label: "Saldo akhir", value: Math.max(0, fin.closing), text: rupiah(fin.closing) },
    ])}` : ""}
  </section>`;

  const stories = data.activities.filter((a) => a.photoIds.some((id) => photos.has(id)) || a.story);
  const photoTotal = stories.reduce((n, a) => n + a.photoIds.filter((id) => photos.has(id)).length, 0);
  const appendix = stories.length ? `<h2 class="page">LAMPIRAN DOKUMENTASI</h2>
    <p class="g-intro">${stories.length} kegiatan &nbsp;•&nbsp; ${photoTotal} foto &nbsp;•&nbsp; tahun ${year}</p>
    ${galleryHtml(stories.map((a) => {
      const program = PROGRAMS.find((p) => p.id === a.program);
      return {
        tag: a.kind === "rapat" ? a.detail.meetingType || "Rapat dan Pertemuan" : `Program ${program?.roman} · ${program?.name}`,
        title: a.title,
        meta: [when(a), a.participants === null ? "" : `${count(a)} peserta`.replace("orang peserta", "peserta")],
        story: a.story ? rich(a.story) : "",
        result: a.result ? rich(a.result) : "",
        photos: a.photoIds.map((id) => photos.get(id)).filter((u): u is string => !!u),
      };
    }), size.w - left - right)}` : "";
  // Kolom "Dok." di tabel menunjuk nomor kartu di lampiran
  const appendixNo = new Map(stories.map((a, i) => [a.id, i + 1]));

  const bab1 = `<h2>BAB I<br>PENDAHULUAN</h2>
    <h3>A. Latar Belakang</h3>${rich(v("latar"))}
    <h3>B. Maksud dan Tujuan</h3>${rich(v("maksud"))}
    <h3>C. Periode Pelaporan</h3>${rich(v("periode"))}`;

  const identity: [string, string][] = [
    ["Nama Organisasi", name], ["Lingkup Daerah", v("identity.scope")], ["Alamat Sekretariat", v("identity.address")],
    ["Ketua", v("identity.ketua")], ["Sekretaris", v("identity.sekretaris")], ["Bendahara", v("identity.bendahara")],
    ["Masa Khidmat", v("identity.term")], ["Jumlah Anggota Terdata", v("member.aktif")], ["Kontak Organisasi", v("identity.contact")],
  ];
  const bab2 = `<h2 class="page">BAB II<br>PROFIL ORGANISASI</h2>
    <h3>A. Identitas Organisasi</h3>
    <table class="plain">${identity.map(([k, val]) => `<tr><td>${e(k)}</td><td>:</td><td>${e(val || "-")}</td></tr>`).join("")}</table>
    <h3>B. Struktur Kepengurusan</h3>
    ${data.officers.length
      ? boardTable(data.officers)
      : "<p>Susunan kepengurusan terlampir.</p>"}
    <h3>C. Data Keanggotaan</h3>
    <p>Jumlah anggota ${e(name)} yang terdata sampai dengan akhir periode pelaporan sebanyak ${e(v("member.aktif"))} orang, dengan rincian sebagai berikut:</p>
    ${table(["No", "Keterangan", "Jumlah"], [
      ...MEMBER_ROWS.map((r, i) => [String(i + 1), e(r.label), e(v(r.key) || "-")]),
      ["", "<b>Total anggota terdata</b>", `<b>${e(v("member.aktif"))}</b>`],
    ], [8, 72, 20])}
    <h3 class="page">D. Gambaran Anggota</h3>
    ${memberChartsHtml(data.stats)}`;

  const bab3 = `<h2 class="page">BAB III<br>PELAKSANAAN LIMA PROGRAM POKOK RENSTRA</h2>
    <p>Pelaksanaan program kerja ${e(name)} selama tahun ${year} mengacu pada Lima Program Pokok RENSTRA IKPM Gontor Periode 2024–2029. Adapun uraian pelaksanaan dan capaian masing-masing program adalah sebagai berikut.</p>
    ${PROGRAMS.map((p, i) => {
      const items = kegiatan.filter((a) => a.program === p.id);
      return `<h3>${"ABCDE"[i]}. PROGRAM POKOK ${p.roman}<br>${e(p.name.toUpperCase())}</h3>
        ${items.length
          ? `${programTable(p.id, items, appendixNo)}<p style="break-after:avoid"><b>Evaluasi:</b></p>${rich(v(`eval.${p.id}`) || "-")}`
          : `<p><b>Belum Terlaksana.</b></p>${rich(v(`belum.${p.id}`) || "Alasan belum diisi.")}${v(`eval.${p.id}`) ? rich(v(`eval.${p.id}`)) : ""}`}`;
    }).join("")}`;

  let balance = fin.openingBalance;
  const financeRows = [
    ["1", "Saldo Awal Tahun", "", "", e(rupiah(balance))],
    ...FINANCE_ROWS.map((r, i) => {
      const amount = fin.money(r.key);
      balance += r.side === "in" ? amount : -amount;
      return [String(i + 2), e(r.label), r.side === "in" && amount ? e(rupiah(amount)) : "-", r.side === "out" && amount ? e(rupiah(amount)) : "-", e(rupiah(balance))];
    }),
    ["", "<b>Jumlah</b>", `<b>${e(rupiah(fin.income))}</b>`, `<b>${e(rupiah(fin.expense))}</b>`, `<b>${e(rupiah(fin.closing))}</b>`],
  ];
  const bab4 = `<h2 class="page">BAB IV<br>ADMINISTRASI DAN PENGELOLAAN ORGANISASI</h2>
    <h3>A. Administrasi Organisasi</h3>
    <p>Administrasi organisasi selama tahun ${year} dilaksanakan melalui pengelolaan surat-menyurat, pendataan anggota, pengarsipan dokumen, serta pemeliharaan komunikasi organisasi.</p>
    ${table(["No", "Komponen Administrasi", "Keterangan"], ADMIN_ROWS.map((r, i) => [String(i + 1), e(r.label), e(v(r.key) || "-")]), [8, 45, 47])}
    <h3>B. Koordinasi dengan Pimpinan Pusat</h3>${rich(v("koordinasi"))}
    <h3>C. Pengelolaan Keuangan</h3>
    ${fin.filled
      ? `${table(["No", "Uraian", "Pemasukan (Rp)", "Pengeluaran (Rp)", "Saldo (Rp)"], financeRows, [7, 33, 20, 20, 20])}
         <p>Saldo akhir periode pelaporan sebesar ${e(rupiah(fin.closing))}.</p>`
      : "<p>Data keuangan belum diisi.</p>"}
    <h3>D. Rapat dan Pertemuan Organisasi</h3>
    ${meetings.length
      ? table(["No", "Jenis Pertemuan", "Agenda", "Waktu", "Peserta", "Hasil Rapat"],
          meetings.map((a, i) => [String(i + 1), e(a.detail.meetingType || "-"), e(a.title), e(when(a)), e(a.audience || count(a)), rich(a.result || "-")]),
          [6, 16, 20, 18, 14, 26])
      : "<p>Belum ada catatan rapat.</p>"}`;

  // Rekapitulasi surat: hitungan sama dengan menu Surat → Rekap. Scan dokumen sengaja tidak ikut.
  const mail = data.letters;
  const inOut = (head: string, rows: { name: string; in: number; out: number }[]) => table(["No", head, "Masuk", "Keluar"],
    rows.map((r, i) => [String(i + 1), e(r.name), String(r.in), String(r.out)]), [8, 62, 15, 15]);
  const topParties = mail.parties.slice(0, 20);
  const rest = mail.parties.slice(20);
  if (rest.length) topParties.push({ name: `${rest.length} lainnya`, in: rest.reduce((n, p) => n + p.in, 0), out: rest.reduce((n, p) => n + p.out, 0) });
  const mailRecap = `<h3 class="page">E. Rekapitulasi Surat Menyurat</h3>
    ${mail.letters.length
      ? `<p>Selama periode pelaporan tercatat ${mail.total.in} surat masuk dan ${mail.total.out} surat keluar.</p>
         ${recapChartHtml(mail, color)}
         <p style="break-after:avoid"><b>Menurut jenis surat</b></p>${inOut("Jenis Surat", mail.types)}
         ${showLetterList ? `${LETTERS_START}<p style="break-after:avoid"><b>Menurut instansi atau orang yang berkomunikasi</b></p>${inOut("Instansi / Orang", topParties)}
         <p>Daftar surat selengkapnya terlampir.</p>${LETTERS_END}` : ""}`
      : "<p>Belum ada surat tercatat.</p>"}`;
  // Nama lawan surat dan perihal hanya untuk yang berhak melihat SEMUA surat (bendahara: hanya buatannya sendiri)
  const mailList = !showLetterList ? "" : mail.letters.length ? `<h2 class="page">LAMPIRAN DAFTAR SURAT</h2>
    ${(["incoming", "outgoing"] as const).map((type) => {
      const items = mail.letters.filter((l) => l.type === type);
      return items.length ? `<h3>Surat ${type === "incoming" ? "Masuk" : "Keluar"}</h3>${table(
        ["No", "Tanggal", "Nomor Surat", "Perihal", type === "incoming" ? "Pengirim" : "Kepada"],
        items.map((l, i) => [String(i + 1), e(day(l.date)), e(l.number || "-"), e(l.subject), e(l.party || "-")]),
        [6, 16, 24, 30, 24])}` : "";
    }).join("")}` : "";

  // Lampiran keuangan: hanya bagian yang diisi
  const { detail, months } = data.ledger;
  const categoryTable = (title: string, side: "in" | "out", rows: typeof detail.income) => {
    if (!rows.length) return "";
    // Dikelompokkan per baris pedoman; rincian lama tanpa kategori di akhir
    const groups = [...categoriesOf(side), { key: undefined, label: "Belum berkategori" }]
      .map((c) => ({ label: c.label, rows: rows.filter((r) => r.category === c.key) })).filter((g) => g.rows.length);
    let no = 0;
    const cells = (c: string[]) => `<tr>${c.map((x) => `<td>${x}</td>`).join("")}</tr>`;
    return `<h3>${title}</h3><table class="data">
      <colgroup><col style="width:8%"><col style="width:62%"><col style="width:30%"></colgroup>
      <thead><tr><th>No</th><th>Uraian</th><th>Jumlah</th></tr></thead>
      ${groups.map((g) => `<tbody class="group"><tr class="group-title"><td colspan="3">${e(g.label)}</td></tr>${
        g.rows.map((r) => cells([String(++no), e(r.label || "-"), e(rupiah(r.amount))])).join("")
      }${cells(["", `<b>Subtotal ${e(g.label)}</b>`, `<b>${e(rupiah(totalOf(g.rows)))}</b>`])}</tbody>`).join("")}
      <tbody>${cells(["", "<b>Total</b>", `<b>${e(rupiah(totalOf(rows)))}</b>`])}</tbody>
    </table>`;
  };
  const recap = months.some((k) => detail.months[k]) ? monthlyRecap(months, detail.months, fin.openingBalance) : [];
  const financeAppendix = !detail.income.length && !detail.expense.length && !recap.length ? "" : `<h2 class="page">LAMPIRAN REKAP KEUANGAN</h2>
    ${categoryTable("Rincian Pemasukan", "in", detail.income)}
    ${categoryTable("Rincian Pengeluaran", "out", detail.expense)}
    ${!recap.length ? "" : `<h3>Rekap Bulanan</h3><p>Saldo awal: ${e(rupiah(fin.openingBalance))}</p>${table(
      ["Bulan", "Pemasukan", "Pengeluaran", "Surplus/(Defisit)", "Saldo Akhir"],
      [...recap.map((r) => [e(monthLabel(r.key)), e(rupiah(r.in)), e(rupiah(r.out)), e(rupiah(r.surplus)), e(rupiah(r.balance))]),
        ["<b>Jumlah</b>", `<b>${e(rupiah(recap.reduce((n, r) => n + r.in, 0)))}</b>`, `<b>${e(rupiah(recap.reduce((n, r) => n + r.out, 0)))}</b>`,
          `<b>${e(rupiah(recap.reduce((n, r) => n + r.surplus, 0)))}</b>`, `<b>${e(rupiah(recap.at(-1)!.balance))}</b>`]],
      [20, 20, 20, 20, 20])}`}`;

  const bab5 = `<h2 class="page">BAB V<br>EVALUASI DAN RENCANA TINDAK LANJUT</h2>
    <h3>A. Capaian Organisasi</h3>${rich(v("capaian") || "-")}
    <h3>B. Kendala dan Tantangan</h3>${rich(v("kendala") || "-")}
    <h3>C. Rencana Tindak Lanjut</h3>
    ${data.plans.length
      ? table(["No", "Program Pokok", "Tanggal Agenda", "Rencana Kegiatan", "Sasaran", "Waktu Pelaksanaan", "Indikator Keberhasilan"],
          [...data.plans].sort((a, b) => a.program - b.program).map((r, i) => [String(i + 1), e(PROGRAMS.find((p) => p.id === r.program)?.name),
            e(r.agenda || "-"), e(r.plan || "-"), e(r.target || "-"), e(r.time || "-"), e(r.indicator || "-")]),
          [5, 18, 12, 20, 14, 13, 18])
      : "<p>Rencana belum diisi.</p>"}
    <h3>D. Rekomendasi kepada Pimpinan Pusat</h3>
    ${rich(v("rekomendasi") || "-")}`;

  // Dokumen final: nama dan jabatan diambil dari penanda tangan; kolom QR diisi saat disajikan (report-sign.server)
  const signRows = signers
    ? `<tr><td>${e(signers.ketua.position)},</td><td>${e(signers.sekretaris.position)},</td></tr>
      <tr class="space"><td>${signatureSlot("ketua")}</td><td>${signatureSlot("sekretaris")}</td></tr>
      <tr><td><b><u>${e(signers.ketua.name)}</u></b></td><td><b><u>${e(signers.sekretaris.name)}</u></b></td></tr>`
    : `<tr><td>Ketua,</td><td>Sekretaris,</td></tr>
      <tr class="space"><td></td><td></td></tr>
      <tr><td><b><u>${e(v("identity.ketua") || "................")}</u></b></td><td><b><u>${e(v("identity.sekretaris") || "................")}</u></b></td></tr>`;
  const bab6 = `<h2 class="page">BAB VI<br>PENUTUP</h2>${rich(v("penutup"))}
    <div class="sign">
      <p>${e(place || "................")}, ${e(date || "................")}<br>${e(name.toUpperCase())}</p>
      <table>${signRows}</table>
    </div>`;

  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Tinos:ital,wght@0,400;0,700;1,400&display=swap" rel="stylesheet">
<style>
  /* Kaki halaman: nama organisasi + lencana nomor halaman (pengganti gambar footer Surat) */
  @page { size: ${size.w}mm ${size.h}mm; margin: ${headerImage ? 0 : top}mm 0 ${Math.max(bottom, 18)}mm 0;
    @bottom-left { content: "${cssString(name)}"; width: ${size.w - left - right - 14}mm; margin: 4mm 0 ${Math.max(bottom, 18) - 13}mm ${left}mm;
      border-top: 0.6mm solid ${color}; font: 600 7.5pt Inter, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #6b7280; text-align: left; vertical-align: middle; }
    @bottom-right { content: counter(page); width: 14mm; margin: 4mm ${right}mm ${Math.max(bottom, 18) - 13}mm 0;
      background: ${color}; border-radius: 0 0 2mm 2mm; font: 800 11pt Inter, sans-serif; color: #fff; text-align: center; vertical-align: middle; } }
  @page cover { margin: 0; @bottom-left { content: none; border: 0; } @bottom-right { content: none; background: none; } }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: "${page.font}", "Times New Roman", serif; font-size: 11pt; line-height: 13.5pt; color: #000; background: #fff; }
  ${documentBodyCss(".rich", page.font)}
  ol, ul { margin: 0 0 8px 24px; }
  ${coverCss(size.w, size.h, color)}
  .glance { padding: ${headerImage ? top : 0}mm ${right}mm 0 ${left}mm; break-after: page; font-family: Inter, sans-serif; font-size: 9.5pt; }
  .glance h2 { font-size: 22pt; color: #111; text-align: left; border-bottom: 3px solid ${color}; padding-bottom: 3mm; margin: 0 0 6mm; }
  .glance h3 { font-size: 11pt; margin: 8mm 0 3mm; }
  .tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; }
  .tile { border: 1px solid #ddd; border-top: 3px solid ${color}; border-radius: 2mm; padding: 4mm; }
  .tile b { display: block; font-size: 24pt; font-weight: 800; line-height: 1.1; }
  .tile span { color: #555; }
  .bar-row { display: flex; align-items: center; gap: 3mm; margin-bottom: 2mm; }
  .bar-label { width: 68mm; line-height: 1.25; }
  .bar-track { flex: 1; height: 4.5mm; }
  .bar { display: block; height: 100%; background: ${color}; border-radius: 0 1.2mm 1.2mm 0; }
  .bar-value { width: 33mm; font-weight: 600; }
  .ax { font: 10px Inter, sans-serif; fill: #555; } .ax.strong { font-weight: 600; fill: #111; }
  table.layout { width: ${size.w}mm; table-layout: fixed; border-collapse: collapse; }
  table.layout > thead > tr > td, table.layout > tbody > tr > td { padding: 0; }
  td.content { padding: 0 ${right}mm 0 ${left}mm !important; }
  .kop { ${headerImage ? `padding-bottom: ${page.headerGap}mm;` : `padding: 0 ${right}mm ${page.headerGap}mm ${left}mm;`} }
  .kop-img { display: block; width: ${size.w}mm; }
  .kop-text { text-align: center; }
  .kop-garis { border-bottom: 3px solid #000; margin-top: 4px; }
  .org-name { font-size: 16pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; line-height: 1.3; }
  .org-detail { font-size: 10pt; margin-top: 2px; }
  h3.page { break-before: page; }
  ${memberChartsCss(color)}
  h2 { text-align: center; font-size: 13pt; margin: 0 0 5mm; }
  h2.page { break-before: page; }
  h3 { font-size: 11pt; margin: 5mm 0 2mm; break-after: avoid; }
  h4 { font-size: 11pt; }
  p { margin: 0 0 2.5mm; text-align: justify; }
  table.data { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9pt; line-height: 1.3; margin: 2mm 0 3mm; }
  table.data th { background: ${color}; color: #fff; border: 1px solid #555; padding: 1.5mm 1mm; }
  table.data td { border: 1px solid #555; padding: 1.2mm 1.5mm; vertical-align: top; overflow-wrap: anywhere; }
  table.data tr { break-inside: avoid; }
  table.data .rich, table.data .rich p, table.data .rich li { font-size: 9pt; line-height: 1.3; text-align: left; margin-bottom: 0; min-height: 0; }
  table.data .rich ul, table.data .rich ol { margin: 0 0 0 4mm; }
  table.data tbody tr:nth-child(even) td { background: #f1f4f8; }
  table.data tbody.group { break-inside: avoid; }
  table.data tbody tr.group-title td { background: #dbe2ec; font-weight: bold; }
  table.plain td { padding: 0 2mm 0.5mm 0; vertical-align: top; }
  .sign { margin-top: 12mm; text-align: center; break-inside: avoid; }
  .sign p { text-align: center; }
  .sign .ttd-qr { width: 26mm; height: 26mm; vertical-align: middle; }
  .sign table { width: 100%; table-layout: fixed; } .sign tr.space td { height: 28mm; }
  p.g-intro { text-align: center; font-family: Inter, Arial, sans-serif; font-size: 9pt; color: #555; margin: -3mm 0 7mm; }
  ${galleryCss(color)}
</style></head><body>
${cover}
${glance}
<table class="layout">
  <thead><tr><td><div class="kop">${kop}</div></td></tr></thead>
  <tbody><tr><td class="content">${bab1}${bab2}${bab3}${bab4}${mailRecap}${bab5}${bab6}${financeAppendix}${LETTERS_START}${mailList}${LETTERS_END}${appendix}</td></tr></tbody>
</table>
</body></html>`;
}
