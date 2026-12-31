// Tabel daftar standar dashboard (docs/rencana-tabel-seragam.md): layar lebar = tabel (judul kolom bisa
// bertingkat), layar sempit = kartu. Tanpa hook, jadi bisa dipakai komponen server maupun client.
import Link from "next/link";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: React.ReactNode;
  /** Kolom berurutan dengan group sama digabung di bawah satu judul. */
  group?: string;
  cell: (row: T, index: number) => React.ReactNode;
  className?: string;
  /** title = judul kartu; actions = tombol di kaki kartu; hidden = tidak ikut kartu */
  card?: "title" | "actions" | "hidden";
};

export function ResponsiveTable<T>({ columns, rows, rowKey, href, empty = "Belum ada data.", replace }: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Tautan pada kolom judul. */
  href?: (row: T) => string;
  empty?: React.ReactNode;
  /** Isi pengganti satu baris penuh (mis. form edit di tempat); null = baris biasa. */
  replace?: (row: T) => React.ReactNode | null;
}) {
  if (!rows.length) return <div className="rounded-lg border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">{empty}</div>;

  const groups: { label?: string; columns: Column<T>[] }[] = [];
  for (const c of columns) {
    const last = groups[groups.length - 1];
    if (c.group && last?.label === c.group) last.columns.push(c);
    else groups.push({ label: c.group, columns: [c] });
  }
  const nested = groups.some((g) => g.label);
  const th = "px-4 py-3 text-left align-bottom font-medium text-muted-foreground";
  const title = columns.find((c) => c.card === "title");
  const actions = columns.filter((c) => c.card === "actions");
  const content = (c: Column<T>, row: T, i: number) => href && c.card === "title"
    ? <Link href={href(row)} className="block hover:underline underline-offset-2">{c.cell(row, i)}</Link>
    : c.cell(row, i);

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-border lg:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/30">
            <tr className="border-b border-border">
              {groups.map((g) => g.label
                ? <th key={g.label} colSpan={g.columns.length} className={cn(th, "text-center")}>{g.label}</th>
                : <th key={g.columns[0]!.key} rowSpan={nested ? 2 : 1} className={th}>{g.columns[0]!.header}</th>)}
            </tr>
            {nested && (
              <tr className="border-b border-border">{groups.filter((g) => g.label).flatMap((g) => g.columns).map((c) => <th key={c.key} className={th}>{c.header}</th>)}</tr>
            )}
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, i) => {
              const other = replace?.(row);
              if (other) return <tr key={rowKey(row)} className="bg-muted/20"><td colSpan={columns.length} className="px-4 py-3">{other}</td></tr>;
              return (
                <tr key={rowKey(row)} className="hover:bg-muted/20">
                  {columns.map((c) => <td key={c.key} className={cn("px-4 py-3 align-top break-words", c.className)}>{content(c, row, i)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
        {rows.map((row, i) => replace?.(row) ? (
          <li key={rowKey(row)} className="min-w-0 rounded-lg border border-border bg-muted/20 p-4">{replace(row)}</li>
        ) : (
          <li key={rowKey(row)} className="min-w-0 rounded-lg border border-border bg-card p-4">
            {title && <div className="mb-3 break-words font-medium">{content(title, row, i)}</div>}
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
              {columns.filter((c) => !c.card).map((c) => (
                <div key={c.key} className="contents">
                  <dt className="text-muted-foreground">{c.header}</dt>
                  <dd className="min-w-0 break-words">{c.cell(row, i)}</dd>
                </div>
              ))}
            </dl>
            {actions.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-end gap-3 border-t border-border pt-3 empty:hidden">
                {actions.map((c) => <div key={c.key}>{c.cell(row, i)}</div>)}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
