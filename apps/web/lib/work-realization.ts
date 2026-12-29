// Isian pelaksanaan program kerja (docs/rencana-program-kerja.md § 7). Aman dipakai di client.
import { isUuid, parseActivity, type ActivityInput } from "@/lib/activities";
import { parseBudget } from "@/lib/work-program";

export const OUTCOME_LABEL = { tercapai: "Target tercapai", sebagian: "Tercapai sebagian", tidak: "Tidak tercapai" } as const;
export const MAX_POSTS = 10;
export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 9 * 1024 * 1024;

export type RealizationInput = Pick<ActivityInput,
  "title" | "startDate" | "endDate" | "location" | "audience" | "participants" | "result" | "story" | "detail" | "photoIds"
> & { outcome: string; obstacles: string; budgetActual: Record<string, string>; postIds: string[] };

/** Ringkasan untuk Laporan Tahunan wajib: tanggal, jumlah hadir, capaian. */
export function parseRealization(input: RealizationInput, program: number) {
  const fail = (error: string) => ({ ok: false as const, error });
  if (!input || typeof input !== "object") return fail("Isian tidak valid.");
  const base = parseActivity({ ...input, kind: "kegiatan", program, docUrl: "" });
  if (!base.ok) return fail(base.error);
  if (base.values.participants === null) return fail("Jumlah hadir wajib diisi.");
  if (!base.values.result) return fail("Capaian wajib diisi.");
  const outcome = input.outcome as keyof typeof OUTCOME_LABEL;
  if (!Object.hasOwn(OUTCOME_LABEL, outcome)) return fail("Pilih kesesuaian target.");
  const { docUrl: _unused, ...values } = base.values;
  return {
    ok: true as const,
    values: {
      ...values, outcome,
      obstacles: (typeof input.obstacles === "string" ? input.obstacles.trim().slice(0, 3000) : "") || null,
      budgetActual: parseBudget(input.budgetActual),
      postIds: Array.isArray(input.postIds) ? [...new Set(input.postIds.filter(isUuid))].slice(0, MAX_POSTS) : [],
    },
  };
}
