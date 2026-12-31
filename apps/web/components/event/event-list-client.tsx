"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { Can } from "@/components/dashboard/permission-context";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus, Search, Pencil, Trash2, CalendarDays, Eye } from "lucide-react";
import { deleteEventAction } from "@/app/(dashboard)/app/[tenant]/event/actions";

// ─── Types ────────────────────────────────────────────────────────────────────

type Event = {
  id:        string;
  slug:      string;
  title:     string;
  eventType: string;
  status:    string;
  startsAt:  Date | null;
  endsAt:    Date | null;
  location:  string | null;
  createdAt: Date;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  draft:      { label: "Draft",       variant: "secondary"    },
  published:  { label: "Dipublikasi", variant: "default"      },
  cancelled:  { label: "Dibatalkan",  variant: "destructive"  },
  completed:  { label: "Selesai",     variant: "outline"      },
};

const TYPE_MAP: Record<string, string> = {
  offline: "Offline",
  online:  "Online",
  hybrid:  "Hybrid",
};

function formatDate(d: Date | null, timezone: string) {
  if (!d) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric", month: "short", year: "numeric", timeZone: timezone,
  }).format(new Date(d));
}

// ─── CreateEventButton ────────────────────────────────────────────────────────

export function CreateEventButton({ slug }: { slug: string }) {
  const router = useRouter();
  return (
    <Button size="sm" onClick={() => router.push(`/app/${slug}/event/acara/new`)}>
      <Plus className="h-4 w-4 mr-1" />
      Event Baru
    </Button>
  );
}

// ─── EventTable ───────────────────────────────────────────────────────────────

export function EventTable({ slug, events: initialEvents, timezone }: { slug: string; events: Event[]; timezone: string }) {
  const [events,  setEvents]  = useState<Event[]>(initialEvents);
  const [search,  setSearch]  = useState("");
  const [delId,   setDelId]   = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = events.filter((e) =>
    e.title.toLowerCase().includes(search.toLowerCase()) ||
    e.location?.toLowerCase().includes(search.toLowerCase())
  );

  function handleDelete(eventId: string) {
    if (!confirm("Hapus event ini? Aksi ini tidak bisa dibatalkan.")) return;
    setDelId(eventId);
    startTransition(async () => {
      const res = await deleteEventAction(slug, eventId);
      if (res.success) {
        setEvents((prev) => prev.filter((e) => e.id !== eventId));
      } else {
        alert(res.error);
      }
      setDelId(null);
    });
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cari event..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <ResponsiveTable
        rows={filtered} rowKey={(e) => e.id} href={(e) => `/app/${slug}/event/acara/${e.id}`}
        empty={<><CalendarDays className="mx-auto mb-3 h-8 w-8" />{search ? "Tidak ada event yang sesuai pencarian." : "Belum ada event. Buat event pertama!"}</>}
        columns={[
          { key: "title", header: "Judul", card: "title", className: "min-w-64", cell: (e) => (
            <><span className="font-medium">{e.title}</span>{e.location && <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{e.location}</span>}</>
          ) },
          { key: "type", header: "Jenis", cell: (e) => <span className="text-muted-foreground">{TYPE_MAP[e.eventType] ?? e.eventType}</span> },
          { key: "date", header: "Tanggal", cell: (e) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(e.startsAt, timezone)}</span> },
          { key: "status", header: "Status", cell: (e) => { const st = STATUS_MAP[e.status] ?? { label: e.status, variant: "outline" as const }; return <Badge variant={st.variant}>{st.label}</Badge>; } },
          { key: "actions", header: "", card: "actions", cell: (e) => (
            <div className="flex items-center justify-end gap-1">
              <Link href={`/app/${slug}/event/acara/${e.id}`}><Button variant="ghost" size="icon" className="h-8 w-8" title="Lihat pendaftaran"><Eye className="h-3.5 w-3.5" /></Button></Link>
              <Link href={`/app/${slug}/event/acara/${e.id}/edit`}><Button variant="ghost" size="icon" className="h-8 w-8" title="Edit"><Pencil className="h-3.5 w-3.5" /></Button></Link>
              <Can action="delete" module="event">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" title="Hapus" onClick={() => handleDelete(e.id)} disabled={isPending && delId === e.id}>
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
