"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Eye, Link2, Search, X } from "lucide-react";
import type { InvoiceListItem } from "@/app/(dashboard)/app/[tenant]/finance/billing/actions";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRp(n: number) {
  return "Rp " + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

const STATUS_LABELS: Record<string, string> = {
  all:                  "Semua",
  draft:                "Draft",
  pending:              "Menunggu",
  waiting_verification: "Verifikasi",
  partial:              "Sebagian",
  paid:                 "Lunas",
  cancelled:            "Batal",
  overdue:              "Jatuh Tempo",
};

const STATUS_BADGE: Record<string, string> = {
  draft:                "bg-muted text-muted-foreground",
  pending:              "bg-yellow-100 text-yellow-700",
  waiting_verification: "bg-blue-100 text-blue-700",
  partial:              "bg-orange-100 text-orange-700",
  paid:                 "bg-green-100 text-green-700",
  cancelled:            "bg-red-100 text-red-700",
  overdue:              "bg-red-200 text-red-800",
};

const SOURCE_LABELS: Record<string, string> = {
  cart:               "Cart",
  order:              "Toko",
  donation:           "Donasi",
  event_registration: "Event",
  manual:             "Manual",
};

const SOURCE_BADGE: Record<string, string> = {
  cart:               "bg-purple-100 text-purple-700",
  order:              "bg-sky-100 text-sky-700",
  donation:           "bg-emerald-100 text-emerald-700",
  event_registration: "bg-amber-100 text-amber-700",
  manual:             "bg-muted text-muted-foreground",
};

// ─── Component ────────────────────────────────────────────────────────────────

type Props = {
  slug:          string;
  rows:          InvoiceListItem[];
  total:         number;
  currentStatus: string;
  currentPage:   number;
  currentSearch: string;
};

const PAGE_SIZE = 20;

export function InvoiceListClient({
  slug, rows, total, currentStatus, currentPage, currentSearch,
}: Props) {
  const router   = useRouter();
  const pathname = usePathname();
  const [search, setSearch] = useState(currentSearch);

  function buildHref(overrides: Record<string, string | number>) {
    const sp = new URLSearchParams();
    const merged = { status: currentStatus, page: currentPage, search: currentSearch, ...overrides };
    Object.entries(merged).forEach(([k, v]) => {
      if (v && v !== "all" && v !== 1 && v !== "") sp.set(k, String(v));
    });
    return `${pathname}${sp.size ? `?${sp}` : ""}`;
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(buildHref({ search, page: 1 }));
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Filter status */}
      <div className="flex gap-1.5 flex-wrap">
        {Object.keys(STATUS_LABELS).map((s) => (
          <Link
            key={s}
            href={buildHref({ status: s, page: 1 })}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
              currentStatus === s
                ? "bg-foreground text-background border-foreground"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {STATUS_LABELS[s]}
          </Link>
        ))}
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor / nama customer..."
            className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        {search && (
          <button
            type="button"
            onClick={() => { setSearch(""); router.push(buildHref({ search: "", page: 1 })); }}
            className="rounded-md border border-border px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Cari
        </button>
      </form>

      <ResponsiveTable
        rows={rows} rowKey={(r) => r.id} href={(r) => `/app/${slug}/finance/billing/invoice/${r.id}`} empty="Belum ada invoice."
        columns={[
          { key: "number", header: "No. Invoice", card: "title", cell: (r) => (
            <span className="block font-mono text-xs">
              {r.invoiceNumber}
              <span className={`mt-0.5 block w-fit rounded px-1.5 py-0.5 text-xs font-medium ${SOURCE_BADGE[r.sourceType] ?? "bg-muted text-muted-foreground"}`}>{SOURCE_LABELS[r.sourceType] ?? r.sourceType}</span>
            </span>
          ) },
          { key: "customer", header: "Customer", cell: (r) => (
            <>
              <span className="block font-medium">{r.customerName}</span>
              <span className="block text-xs text-muted-foreground">{r.itemCount} item{r.voucherCode && <span className="ml-1.5 font-mono text-green-600">· {r.voucherCode}</span>}</span>
            </>
          ) },
          { key: "total", header: "Total", cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatRp(r.total)}</span> },
          { key: "paid", header: "Terbayar", cell: (r) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">{r.paidAmount > 0 ? formatRp(r.paidAmount) : "—"}</span> },
          { key: "due", header: "Jatuh Tempo", cell: (r) => <span className="text-muted-foreground">{r.dueDate ? formatDate(r.dueDate + "T00:00:00") : "—"}</span> },
          { key: "status", header: "Status", cell: (r) => <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[r.status] ?? "bg-muted text-muted-foreground"}`}>{STATUS_LABELS[r.status] ?? r.status}</span> },
          { key: "actions", header: "", card: "actions", cell: (r) => (
            <div className="flex items-center justify-end gap-3">
              <Link href={`/app/${slug}/finance/billing/invoice/${r.id}`} title="Detail" className="text-muted-foreground transition-colors hover:text-foreground"><Eye className="h-4 w-4" /></Link>
              <Link href={`/${slug}/invoice/${r.id}`} target="_blank" rel="noopener noreferrer" title="Invoice Publik" className="text-muted-foreground transition-colors hover:text-foreground"><Link2 className="h-4 w-4" /></Link>
            </div>
          ) },
        ]}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{total} invoice ditemukan</span>
          <div className="flex gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={buildHref({ page: p })}
                className={`rounded-md px-2.5 py-1 border text-xs ${
                  p === currentPage
                    ? "bg-foreground text-background border-foreground"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                {p}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
