"use client";

// Tabel responsif standar: layar lebar = tabel (judul kolom bisa bertingkat), layar sempit = kartu.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  /** Kolom berurutan dengan group sama digabung di bawah satu judul. */
  group?: string;
  cell: (row: T, index: number) => React.ReactNode;
  className?: string;
  /** title = judul kartu; hidden = tidak ikut kartu */
  card?: "title" | "hidden";
};

export function ResponsiveTable<T>({ columns, rows, rowKey, href, empty = "Belum ada data." }: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  href?: (row: T) => string;
  empty?: string;
}) {
  const router = useRouter();
  if (!rows.length) return <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{empty}</p>;

  const groups: { label?: string; columns: Column<T>[] }[] = [];
  for (const c of columns) {
    const last = groups[groups.length - 1];
    if (c.group && last?.label === c.group) last.columns.push(c);
    else groups.push({ label: c.group, columns: [c] });
  }
  const nested = groups.some((g) => g.label);
  const th = "border border-border bg-muted/50 px-3 py-2 text-left align-bottom text-xs font-semibold";
  const title = columns.find((c) => c.card === "title");

  return (
    <>
      <div className="hidden xl:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              {groups.map((g) => g.label
                ? <th key={g.label} colSpan={g.columns.length} className={cn(th, "text-center")}>{g.label}</th>
                : <th key={g.columns[0]!.key} rowSpan={nested ? 2 : 1} className={th}>{g.columns[0]!.header}</th>)}
            </tr>
            {nested && (
              <tr>{groups.filter((g) => g.label).flatMap((g) => g.columns).map((c) => <th key={c.key} className={th}>{c.header}</th>)}</tr>
            )}
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={rowKey(row)}
                onClick={href ? () => router.push(href(row)) : undefined}
                className={cn(href && "cursor-pointer hover:bg-muted/30")}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn("border border-border px-3 py-2 align-top break-words", c.className)}>
                    {href && c.card === "title"
                      ? <Link href={href(row)} onClick={(e) => e.stopPropagation()} className="block hover:underline">{c.cell(row, i)}</Link>
                      : c.cell(row, i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
        {rows.map((row, i) => {
          const body = (
            <>
              {title && <div className="mb-3">{title.cell(row, i)}</div>}
              <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
                {columns.filter((c) => !c.card).map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-muted-foreground">{c.header}</dt>
                    <dd className="min-w-0 break-words">{c.cell(row, i)}</dd>
                  </div>
                ))}
              </dl>
            </>
          );
          return (
            <li key={rowKey(row)} className="rounded-lg border border-border bg-card">
              {href ? <Link href={href(row)} className="block p-4">{body}</Link> : <div className="p-4">{body}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
