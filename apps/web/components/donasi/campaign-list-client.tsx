"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { Can } from "@/components/dashboard/permission-context";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Pencil,
  Trash2,
  Plus,
  Search,
  HeartHandshake,
} from "lucide-react";
import {
  deleteCampaignAction,
} from "@/app/(dashboard)/app/[tenant]/donasi/actions";

// ─── Types ────────────────────────────────────────────────────────────────────

type Campaign = {
  id:              string;
  slug:            string;
  title:           string;
  campaignType:    string;
  status:          string;
  targetAmount:    string | null;
  collectedAmount: string;
  createdAt:       Date;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRupiah(amount: string | null) {
  if (!amount) return null;
  const n = parseFloat(amount);
  return "Rp " + new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0 }).format(n);
}

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  draft:    { label: "Draft",    variant: "secondary" },
  active:   { label: "Aktif",   variant: "default"   },
  closed:   { label: "Ditutup", variant: "outline"   },
  archived: { label: "Arsip",   variant: "outline"   },
};

const TYPE_MAP: Record<string, string> = {
  donasi: "Donasi",
  zakat:  "Zakat",
  wakaf:  "Wakaf",
  qurban: "Qurban",
};

// ─── CreateButton ─────────────────────────────────────────────────────────────

export function CreateCampaignButton({ slug }: { slug: string }) {
  const router = useRouter();

  return (
    <Button onClick={() => router.push(`/app/${slug}/donasi/campaign/new`)} size="sm">
      <Plus className="h-4 w-4 mr-1.5" />
      Campaign Baru
    </Button>
  );
}

// ─── CampaignTable ────────────────────────────────────────────────────────────

export function CampaignTable({
  slug,
  campaigns,
}: {
  slug:      string;
  campaigns: Campaign[];
}) {
  const [search,  setSearch]  = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [, startTransition]   = useTransition();

  const filtered = campaigns.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.slug.toLowerCase().includes(search.toLowerCase())
  );

  function handleDelete(id: string) {
    if (!confirm("Hapus campaign ini? Aksi ini tidak bisa dibatalkan.")) return;
    setDeleting(id);
    startTransition(async () => {
      await deleteCampaignAction(slug, id);
      setDeleting(null);
    });
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cari campaign..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 h-9"
        />
      </div>

      <ResponsiveTable
        rows={filtered} rowKey={(c) => c.id} href={(c) => `/app/${slug}/donasi/campaign/${c.id}`}
        empty={<><HeartHandshake className="mx-auto mb-3 h-8 w-8" />{search ? "Tidak ada campaign yang cocok" : "Belum ada campaign"}</>}
        columns={[
          { key: "title", header: "Campaign", card: "title", className: "min-w-64", cell: (c) => (
            <><span className="font-medium">{c.title}</span><span className="block font-mono text-xs font-normal text-muted-foreground">{c.slug}</span></>
          ) },
          { key: "type", header: "Jenis", cell: (c) => <span className="text-muted-foreground">{TYPE_MAP[c.campaignType] ?? c.campaignType}</span> },
          { key: "status", header: "Status", cell: (c) => { const st = STATUS_MAP[c.status] ?? { label: c.status, variant: "outline" as const }; return <Badge variant={st.variant}>{st.label}</Badge>; } },
          { key: "collected", header: "Terkumpul", cell: (c) => <span className="font-medium text-green-700">{formatRupiah(c.collectedAmount) ?? "Rp 0"}</span> },
          { key: "target", header: "Target", cell: (c) => <span className="text-muted-foreground">{c.targetAmount ? formatRupiah(c.targetAmount) : "—"}</span> },
          { key: "actions", header: "", card: "actions", cell: (c) => (
            <div className="flex items-center justify-end gap-1">
              <Link href={`/app/${slug}/donasi/campaign/${c.id}/edit`}><Button variant="ghost" size="icon" className="h-8 w-8" title="Edit"><Pencil className="h-3.5 w-3.5" /></Button></Link>
              <Can action="delete" module="donasi">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" title="Hapus" disabled={deleting === c.id} onClick={() => handleDelete(c.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </Can>
            </div>
          ) },
        ]}
      />
    </div>
  );
}
