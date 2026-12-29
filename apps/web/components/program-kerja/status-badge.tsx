import { STATUS_LABEL } from "@/lib/work-program";

const STYLE = {
  draft:     "bg-muted text-muted-foreground",
  submitted: "bg-amber-100 text-amber-800",
  approved:  "bg-green-100 text-green-800",
} as const;

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABEL }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}
