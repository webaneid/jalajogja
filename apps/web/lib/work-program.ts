// Aturan isian Program Kerja (docs/rencana-program-kerja.md § 4). Aman dipakai di client.
import { PROGRAMS, isUuid } from "@/lib/activities";
import { cleanRich } from "@/lib/rich-text";

export const PRIORITY_LABEL = { tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" } as const;
export const STATUS_LABEL = { draft: "Draf", submitted: "Diajukan", approved: "Disahkan" } as const;
export const ACTION_LABEL = { submit: "Diajukan", approve: "Disahkan", return: "Dikembalikan", reopen: "Dibuka untuk revisi",
  postpone: "Ditunda", cancel: "Dibatalkan", resume: "Dilanjutkan" } as const;
export const FLOW_ACTIONS: string[] = ["submit", "approve", "return", "reopen"];
export const BUDGET_SOURCES = [
  { key: "kas",     label: "Kas Organisasi" },
  { key: "iuran",   label: "Iuran" },
  { key: "sponsor", label: "Sponsor/Donasi" },
  { key: "lain",    label: "Lainnya" },
] as const;
export const PH_LABEL = "Pengurus Harian";

export type WorkProgramInput = {
  termId: string; divisionId: string; program: number | null; year: number | null; title: string; priority: string;
  background: string; objective: string; audience: string; target: string; steps: string;
  startMonth: string; endMonth: string; timeNote: string; frequency: string; location: string;
  picOfficerId: string; picText: string; budget: Record<string, string>; risks: string; notes: string;
};

export type TermRange = { startDate: string; endDate: string | null };

const NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const monthLabel = (ym: string) => `${NAMES[Number(ym.slice(5, 7)) - 1] ?? ""} ${ym.slice(0, 4)}`.trim();
export const scheduleLabel = (start: string, end: string) =>
  start === end ? monthLabel(start) : `${monthLabel(start)} – ${monthLabel(end)}`;

/** Tahun yang dicakup periode. Tanpa tanggal selesai: sampai lima tahun sejak mulai. */
export function termYears(term: TermRange): number[] {
  const from = Number(term.startDate.slice(0, 4));
  const to = term.endDate ? Number(term.endDate.slice(0, 4)) : from + 4;
  return Array.from({ length: Math.max(1, Math.min(to - from + 1, 12)) }, (_, i) => from + i);
}

/** Bulan yang boleh dipilih (YYYY-MM): di dalam periode, dan di dalam tahun bila program tahunan. */
export function monthChoices(term: TermRange, year: number | null): string[] {
  const first = term.startDate.slice(0, 7);
  const last = term.endDate?.slice(0, 7) ?? "9999-12";
  return (year ? [year] : termYears(term))
    .flatMap((y) => NAMES.map((_, m) => `${y}-${String(m + 1).padStart(2, "0")}`))
    .filter((ym) => ym >= first && ym <= last);
}

export const budgetTotal = (budget: Record<string, number>) =>
  BUDGET_SOURCES.reduce((sum, s) => sum + (budget[s.key] ?? 0), 0);
export const rupiah = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseBudget(input: Record<string, string> | undefined) {
  const budget: Record<string, number> = {};
  for (const s of BUDGET_SOURCES) {
    const n = Number(String(input?.[s.key] ?? "").replace(/\D/g, "").slice(0, 13));
    if (n > 0) budget[s.key] = n;
  }
  return budget;
}

/** Periksa isian dari client terhadap rentang periode; hasilnya siap disimpan. */
export function parseWorkProgram(input: WorkProgramInput, term: TermRange) {
  const fail = (error: string) => ({ ok: false as const, error });
  const title = text(input.title, 200);
  if (!title) return fail("Nama program wajib diisi.");
  const program = PROGRAMS.find((p) => p.id === input.program)?.id;
  if (!program) return fail("Pilih Program Pokok.");
  const year = input.year === null ? null : Number(input.year);
  if (year !== null && !termYears(term).includes(year)) return fail("Tahun di luar periode kepengurusan.");
  const objective = text(input.objective, 2000);
  const audience = text(input.audience, 500);
  const target = text(input.target, 2000);
  if (!objective) return fail("Tujuan wajib diisi.");
  if (!audience) return fail("Sasaran/peserta wajib diisi.");
  if (!target) return fail("Target terukur wajib diisi.");
  const months = monthChoices(term, year);
  if (!months.includes(input.startMonth) || !months.includes(input.endMonth)) return fail("Pilih bulan mulai dan selesai.");
  if (input.endMonth < input.startMonth) return fail("Bulan selesai tidak boleh sebelum bulan mulai.");
  const frequency = Number(String(input.frequency ?? "").trim() || "1");
  if (!Number.isInteger(frequency) || frequency < 1 || frequency > 500) return fail("Jumlah pelaksanaan harus 1–500.");
  const picOfficerId = isUuid(input.picOfficerId) ? input.picOfficerId.toLowerCase() : null;
  const picText = text(input.picText, 200) || null;
  if (!picOfficerId && !picText) return fail("Penanggung jawab wajib diisi.");
  const background = cleanRich(input.background), steps = cleanRich(input.steps);
  if (background === null || steps === null) return fail("Isian terlalu panjang.");

  const budget = parseBudget(input.budget);

  return {
    ok: true as const,
    values: {
      program, year, title, objective, audience, target, frequency, picOfficerId, picText, budget,
      priority: (input.priority === "tinggi" || input.priority === "rendah" ? input.priority : "sedang") as keyof typeof PRIORITY_LABEL,
      startMonth: input.startMonth, endMonth: input.endMonth,
      background: background || null, steps: steps || null,
      timeNote: text(input.timeNote, 200) || null, location: text(input.location, 200) || null,
      risks: text(input.risks, 2000) || null, notes: text(input.notes, 2000) || null,
    },
  };
}

// ── Keadaan pelaksanaan (hanya program yang disahkan) ────────────────────────

export const STATE_LABEL = {
  terjadwal: "Terjadwal", bulan_ini: "Bulan Ini", berjalan: "Berjalan", lewat: "Lewat Jadwal",
  selesai: "Selesai", ditunda: "Ditunda", dibatalkan: "Dibatalkan",
} as const;
export type ProgramState = keyof typeof STATE_LABEL;

export function programState(p: {
  status: string; stateOverride: "ditunda" | "dibatalkan" | null; startMonth: string; endMonth: string; frequency: number; done: number;
}, month: string): ProgramState | null {
  if (p.status !== "approved") return null;
  if (p.stateOverride) return p.stateOverride;
  if (p.done >= p.frequency) return "selesai";
  if (month > p.endMonth) return "lewat";
  if (p.done > 0) return "berjalan";
  return month < p.startMonth ? "terjadwal" : "bulan_ini";
}

/** Bulan berjalan di Indonesia (WIB), YYYY-MM. */
export const currentMonth = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);
