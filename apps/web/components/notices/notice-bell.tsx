"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function NoticeBell({ slug, unread, latest }: {
  slug: string; unread: number; latest: { id: string; title: string; senderName: string; isNew: boolean }[];
}) {
  const href = `/app/${slug}/notifikasi`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ""}`}
        className="relative rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        {latest.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Belum ada notifikasi.</p>}
        {latest.map((n) => (
          <DropdownMenuItem key={n.id} asChild>
            <Link href={href} className="flex flex-col items-start gap-0.5">
              <span className={`text-sm ${n.isNew ? "font-semibold" : ""}`}>{n.title}</span>
              <span className="text-xs text-muted-foreground">{n.senderName}</span>
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href={href} className="justify-center text-sm font-medium">Lihat semua</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
