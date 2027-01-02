"use client";

import { Can } from "@/components/dashboard/permission-context";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, FileText, Eye, FileDown, Copy } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { ResponsiveTable } from "@/components/ui/responsive-table";
import { deleteLetterAction } from "@/app/(dashboard)/app/[tenant]/letters/actions";

type LetterRow = {
  id:           string;
  letterNumber: string | null;
  subject:      string;
  sender:       string;
  recipient:    string;
  letterDate:   string;
  status:       string;
  isBulk:       boolean;
  pdfUrl:       string | null;
  createdAt:    Date;
  typeName:     string | null;
  agendaNumber: string | null;
  isArchive:    boolean;
};

type Props = {
  slug:           string;
  type:           "outgoing" | "incoming" | "internal";
  initialLetters: LetterRow[];
};

const STATUS_LABELS: Record<string, string> = {
  draft:    "Draft",
  sent:     "Terkirim",
  pending:  "Menunggu diterima",
  received: "Diterima",
  archived: "Diarsipkan",
};

const STATUS_COLORS: Record<string, string> = {
  draft:    "bg-zinc-100 text-zinc-600",
  sent:     "bg-blue-100 text-blue-700",
  pending:  "bg-amber-100 text-amber-700",
  received: "bg-green-100 text-green-700",
  archived: "bg-yellow-100 text-yellow-700",
};

const TYPE_NEW_HREF: Record<string, string> = {
  outgoing: "keluar/new",
  incoming: "masuk/new",
  internal: "nota/new",
};

const TYPE_PREFIX: Record<string, string> = {
  outgoing: "keluar",
  incoming: "masuk",
  internal: "nota",
};

export function LetterListClient({ slug, type, initialLetters }: Props) {
  const [letters, setLetters] = useState<LetterRow[]>(initialLetters);
  const [search,  setSearch]  = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const q = search.trim().toLowerCase();
  const filtered = letters.filter((l) =>
    (!q || [l.subject, l.letterNumber, l.sender, l.recipient, l.agendaNumber].some((v) => (v ?? "").toLowerCase().includes(q)))
    && (!typeFilter || l.typeName === typeFilter)
    && (!from || l.letterDate >= from)
    && (!to || l.letterDate <= to)
  );
  const PER_PAGE = 25;
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const typeOptions = [...new Set(letters.map((l) => l.typeName).filter((x): x is string => !!x))]
    .map((n) => ({ value: n, label: n }));

  function handleDelete(letterId: string) {
    const l = letters.find((x) => x.id === letterId);
    if (!confirm(`Hapus surat "${l?.subject || letterId}"?`)) return;
    setError("");

    startTransition(async () => {
      const res = await deleteLetterAction(slug, letterId);
      if (res.success) {
        setLetters((prev) => prev.filter((x) => x.id !== letterId));
      } else {
        setError(res.error);
      }
    });
  }

  const newHref  = `/app/${slug}/letters/${TYPE_NEW_HREF[type]}`;
  const prefix   = `/app/${slug}/letters/${TYPE_PREFIX[type]}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Cari surat…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="flex-1 max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <Link
          href={newHref}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          {type === "incoming" ? "Catat Surat Masuk" : type === "internal" ? "Nota Dinas Baru" : "Surat Baru"}
        </Link>
        {type !== "internal" && (
          <Link href={`${prefix}/lama`} className="inline-flex items-center rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted/40">
            {type === "outgoing" ? "Unggah Surat" : "Catat Surat Lama"}
          </Link>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        {typeOptions.length > 0 && (
          <Combobox options={typeOptions} value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setPage(1); }}
            placeholder="Semua jenis" searchPlaceholder="Cari jenis…" clearable className="w-52" />
        )}
        <input type="date" aria-label="Dari tanggal" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
        <span className="text-sm text-muted-foreground">s.d.</span>
        <input type="date" aria-label="Sampai tanggal" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }}
          className="rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
        {type === "incoming" && (
          <a href={`/api/letters/agenda?slug=${encodeURIComponent(slug)}&year=${(from || new Date().toISOString()).slice(0, 4)}`}
            className="ml-auto rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted/40">
            Ekspor Buku Agenda
          </a>
        )}
      </div>

      <ResponsiveTable
        rows={visible} rowKey={(l) => l.id} href={(l) => `${prefix}/${l.id}`}
        empty={<><FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />{search ? "Tidak ada surat yang cocok" : "Belum ada surat"}</>}
        columns={[
          { key: "number", header: "Nomor", className: "whitespace-nowrap", cell: (l) => <span className="font-mono text-xs text-muted-foreground">{l.letterNumber ?? "—"}</span> },
          { key: "subject", header: "Perihal", card: "title", className: "min-w-48", cell: (l) => (
            <span className="font-medium">
              {l.subject || <span className="italic text-muted-foreground">Tanpa perihal</span>}
              {l.isArchive && <span className="ml-1.5 rounded border border-border px-1.5 text-[10px] font-normal text-muted-foreground">{type === "outgoing" ? "Unggahan" : "Data Lama"}</span>}
              {l.isBulk && <span title="Surat massal"><Copy className="ml-1.5 inline h-3 w-3 text-muted-foreground/60" /></span>}
            </span>
          ) },
          { key: "party", header: type === "incoming" ? "Pengirim" : "Kepada", cell: (l) => <span className="text-muted-foreground">{type === "incoming" ? l.sender : l.recipient}</span> },
          { key: "date", header: "Tanggal", className: "whitespace-nowrap", cell: (l) => <span className="text-muted-foreground">{l.letterDate}</span> },
          { key: "status", header: "Status", cell: (l) => (
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[l.status] ?? "bg-muted text-muted-foreground"}`}>{STATUS_LABELS[l.status] ?? l.status}</span>
          ) },
          { key: "actions", header: "", card: "actions", cell: (l) => (
            <div className="flex items-center justify-end gap-2">
              <Link href={`${prefix}/${l.id}`} title="Lihat detail" className="text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /></Link>
              {l.pdfUrl && (
                <a href={l.pdfUrl} target="_blank" rel="noopener noreferrer" title="Download PDF" className="text-muted-foreground hover:text-foreground"><FileDown className="h-4 w-4" /></a>
              )}
              <Link href={`${prefix}/${l.id}/edit`} title="Edit" className="text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></Link>
              <Can action="delete" module="surat">
                <button type="button" onClick={() => handleDelete(l.id)} disabled={pending} title="Hapus" className="text-muted-foreground hover:text-destructive disabled:opacity-40"><Trash2 className="h-4 w-4" /></button>
              </Can>
            </div>
          ) },
        ]}
      />

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Halaman {current} dari {pages} · {filtered.length} surat</span>
          <span className="flex gap-2">
            <button type="button" disabled={current <= 1} onClick={() => setPage(current - 1)}
              className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">Sebelumnya</button>
            <button type="button" disabled={current >= pages} onClick={() => setPage(current + 1)}
              className="rounded-md border border-border px-3 py-1.5 disabled:opacity-40">Berikutnya</button>
          </span>
        </div>
      )}
    </div>
  );
}
