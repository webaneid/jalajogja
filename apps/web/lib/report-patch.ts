// Saring isian laporan dari client: hanya kunci yang dikenal, panjang dibatasi.
import type { ReportCover, ReportPlanRow } from "@jalajogja/db";
import { isUuid, PROGRAMS } from "@/lib/activities";
import { isCoverDesign } from "@/lib/report-cover";
import { cleanRich } from "@/lib/rich-text";
import { ALL_FIELDS, MAX_PLANS } from "@/lib/report-fields";
import { cleanFinance } from "@/lib/report-finance";

export const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

export function cleanPatch(patch: { fields?: Record<string, unknown>; plans?: unknown; cover?: ReportCover; finance?: unknown }) {
  const kinds = new Map(ALL_FIELDS.map((f) => [f.key, f.kind]));
  const fields: Record<string, string> = {};
  for (const [key, raw] of Object.entries(patch?.fields ?? {})) {
    const kind = kinds.get(key);
    if (!kind) continue;
    let v = typeof raw === "string" ? raw.replace(/\r\n/g, "\n").trim() : "";
    if (kind === "money") v = v.replace(/\D/g, "").slice(0, 14);
    else if (kind === "text") {
      const rich = cleanRich(v);
      if (rich === null) return { ok: false as const, error: "Isian terlalu panjang." };
      v = rich;
    } else v = v.slice(0, 300);
    if (kind === "date" && v && !isDate(v)) return { ok: false as const, error: "Tanggal tidak valid." };
    fields[key] = v;
  }
  let plans: ReportPlanRow[] | undefined;
  if (Array.isArray(patch?.plans)) {
    const cell = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 300) : "");
    plans = patch.plans.slice(0, MAX_PLANS).flatMap((r: Record<string, unknown>) => {
      const program = PROGRAMS.find((p) => p.id === r?.program)?.id;
      const row = { agenda: cell(r?.agenda), plan: cell(r?.plan), target: cell(r?.target), time: cell(r?.time), indicator: cell(r?.indicator) };
      return program && Object.values(row).some(Boolean) ? [{ program, ...row }] : [];
    });
  }
  let cover: ReportCover | undefined;
  const c = patch?.cover;
  if (c && isCoverDesign(c.design)) {
    const focus = Math.round(Number(c.focus));
    cover = {
      design: c.design,
      photoId: isUuid(c.photoId) ? c.photoId : null,
      customId: isUuid(c.customId) ? c.customId : null,
      focus: Number.isFinite(focus) ? Math.min(100, Math.max(0, focus)) : 50,
    };
  }
  const finance = patch?.finance === undefined ? undefined : cleanFinance(patch.finance);
  if (finance && [...finance.income, ...finance.expense].some((r) => !r.category))
    return { ok: false as const, error: "Pilih kategori untuk tiap baris rincian keuangan." };
  return { ok: true as const, fields, plans, cover, finance };
}
