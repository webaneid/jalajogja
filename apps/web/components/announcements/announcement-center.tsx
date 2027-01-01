"use client";

// Satu sumber data pengumuman untuk semua lonceng + popup urgent (docs/rencana-pengumuman.md § 3).
// Dipasang sekali di layout publik. Status baca: anggota di server, pengunjung di peramban.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { AnnouncementItem } from "@/lib/announcements.server";

type Center = {
  items: AnnouncementItem[];
  unread: number;
  baseUrl: string;
  listPath: string;
  markRead: (ids: string[]) => void;
};

const Ctx = createContext<Center | null>(null);
export const useAnnouncements = () => useContext(Ctx);

const storeKey = (slug: string) => `pengumuman-dibaca:${slug}`;

function localRead(slug: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(slug)) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// dashboard = lonceng pengurus: pengumuman antar-organisasi, status baca hanya di server
export function AnnouncementProvider({ slug, baseUrl, dashboard = false, children }: {
  slug: string; baseUrl: string; dashboard?: boolean; children: React.ReactNode;
}) {
  const listPath = dashboard ? "/pengumuman/masuk" : "/pengumuman";
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const pathname = usePathname();

  useEffect(() => {
    let stale = false;
    fetch(`/api/pengumuman?slug=${encodeURIComponent(slug)}${dashboard ? "&dashboard=1" : ""}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { items: AnnouncementItem[]; loggedIn: boolean } | null) => {
        if (stale || !data) return;
        const seen = new Set(dashboard ? [] : localRead(slug));
        setItems(data.items.map((i) => ({ ...i, read: i.read || seen.has(i.id) })));
      })
      .catch(() => { /* lonceng kosong lebih baik daripada halaman rusak */ });
    return () => { stale = true; };
  }, [slug, pathname, dashboard]);

  const markRead = useCallback((ids: string[]) => {
    if (!ids.length) return;
    try {
      localStorage.setItem(storeKey(slug), JSON.stringify([...new Set([...localRead(slug), ...ids])].slice(-200)));
    } catch { /* mode privat: cukup di memori */ }
    setItems((list) => list.map((i) => (ids.includes(i.id) ? { ...i, read: true } : i)));
    // Pengunjung tanpa sesi: server tidak menyimpan apa pun
    void fetch("/api/pengumuman", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, ids, dashboard }),
      keepalive: true,
    }).catch(() => {});
  }, [slug, dashboard]);

  const value = useMemo(
    () => ({ items, baseUrl, listPath, markRead, unread: items.filter((i) => !i.read).length }),
    [items, baseUrl, listPath, markRead],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <UrgentPopup center={value} onAnnouncementPage={pathname.includes("/pengumuman/")} />
    </Ctx.Provider>
  );
}

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function ItemRow({ item, baseUrl, onOpen }: { item: AnnouncementItem; baseUrl: string; onOpen: () => void }) {
  return (
    <Link href={`${baseUrl}${item.path}`} onClick={onOpen} className="flex gap-3 px-3 py-2.5 hover:bg-muted/60">
      {item.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.coverUrl} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
      )}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm leading-snug text-foreground", item.read ? "font-normal" : "font-semibold")}>
          {item.urgent && <span className="mr-1 rounded bg-red-600 px-1 py-0.5 text-[10px] font-bold text-white">PENTING</span>}
          {item.title}
        </span>
        <span className="block text-xs text-muted-foreground">
          {item.sender ? `${item.sender} · ` : ""}{fmt(item.publishedAt)}{item.membersOnly ? " · Khusus anggota" : ""}
        </span>
      </span>
      {!item.read && <span aria-label="Belum dibaca" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-600" />}
    </Link>
  );
}

export function AnnouncementBell({ className = "flex", iconClassName = "h-4 w-4" }: { className?: string; iconClassName?: string }) {
  const center = useAnnouncements();
  const [open, setOpen] = useState(false);
  if (!center) return null;
  const { items, unread, baseUrl, listPath, markRead } = center;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `Pengumuman, ${unread} belum dibaca` : "Pengumuman"}
          className={cn(
            "relative items-center justify-center h-8 w-8 shrink-0 rounded-full hover:bg-muted/60 text-muted-foreground transition-colors",
            className,
          )}
        >
          <Bell className={iconClassName} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[1.1rem] h-[1.1rem] rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] p-0 text-foreground">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <p className="text-sm font-semibold">Pengumuman</p>
          {unread > 0 && (
            <button type="button" onClick={() => markRead(items.filter((i) => !i.read).map((i) => i.id))} className="text-xs text-muted-foreground hover:text-foreground">
              Tandai sudah dibaca
            </button>
          )}
        </div>
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-border">
          {items.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Belum ada pengumuman.</p>}
          {items.map((i) => (
            <ItemRow key={i.id} item={i} baseUrl={baseUrl} onOpen={() => { markRead([i.id]); setOpen(false); }} />
          ))}
        </div>
        <Link href={`${baseUrl}${listPath}`} onClick={() => setOpen(false)} className="block border-t border-border px-3 py-2 text-center text-xs font-medium hover:bg-muted/60">
          Lihat semua
        </Link>
      </PopoverContent>
    </Popover>
  );
}

// Urgent: muncul sampai dibaca atau ditutup; beberapa sekaligus jadi satu daftar.
function UrgentPopup({ center, onAnnouncementPage }: { center: Center; onAnnouncementPage: boolean }) {
  const urgent = center.items.filter((i) => i.urgent && !i.read);
  if (onAnnouncementPage || urgent.length === 0) return null;
  const close = () => center.markRead(urgent.map((i) => i.id));

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="public-layout max-w-md gap-3 p-0">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>Pengumuman penting</DialogTitle>
          <DialogDescription>Ketuk untuk membaca.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-border border-t border-border">
          {urgent.map((i) => (
            <ItemRow key={i.id} item={i} baseUrl={center.baseUrl} onOpen={() => center.markRead([i.id])} />
          ))}
        </div>
        <div className="px-4 pb-4">
          <button type="button" onClick={close} className="btn btn-outline-dark btn-sm btn-full">Tutup</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Dipasang di halaman baca: membuka pengumuman = sudah dibaca. */
export function MarkAnnouncementRead({ id }: { id: string }) {
  const center = useAnnouncements();
  const markRead = center?.markRead;
  const loaded = center?.items.some((i) => i.id === id && !i.read);
  useEffect(() => { markRead?.([id]); }, [id, markRead, loaded]);
  return null;
}
