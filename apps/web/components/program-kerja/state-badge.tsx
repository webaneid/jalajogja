import { STATE_LABEL, type ProgramState } from "@/lib/work-program";

const STYLE: Record<ProgramState, string> = {
  terjadwal: "bg-muted text-muted-foreground", bulan_ini: "bg-blue-100 text-blue-800", berjalan: "bg-blue-100 text-blue-800",
  lewat: "bg-red-100 text-red-800", selesai: "bg-green-100 text-green-800", ditunda: "bg-amber-100 text-amber-800",
  dibatalkan: "bg-muted text-muted-foreground line-through",
};

export function StateBadge({ state }: { state: ProgramState }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[state]}`}>{STATE_LABEL[state]}</span>;
}
