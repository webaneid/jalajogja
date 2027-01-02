// Kartu "Sinergi & Laporan" di formulir Event (docs/rencana-event-sinergi.md). Aman dipakai di client.
export type EventSynergy = {
  share:  { all: boolean; orgIds: string[] };
  report: { include: boolean; program: number | null; audience: string; result: string };
  workProgramId: string;
  /** Capaian sudah diisi di Laporan (berformat) — tidak ditimpa dari sini. */
  resultLocked?: boolean;
};
export type EventSynergyOptions = { canShare: boolean; canReport: boolean; orgs: { value: string; label: string }[];
  /** Program Kerja yang boleh dipilih orang ini. */
  programs: { value: string; label: string }[];
};
export const EMPTY_SYNERGY: EventSynergy = {
  share:  { all: false, orgIds: [] },
  report: { include: false, program: null, audience: "", result: "" },
  workProgramId: "",
};
