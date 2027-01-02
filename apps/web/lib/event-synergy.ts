// Kartu "Sinergi & Laporan" di formulir Event (docs/rencana-event-sinergi.md). Aman dipakai di client.
export type EventSynergy = {
  share:  { all: boolean; orgIds: string[] };
  report: { include: boolean; program: number | null; audience: string; expected: string };
};
export type EventSynergyOptions = { canShare: boolean; canReport: boolean; orgs: { value: string; label: string }[] };
export const EMPTY_SYNERGY: EventSynergy = {
  share:  { all: false, orgIds: [] },
  report: { include: false, program: null, audience: "", expected: "" },
};
