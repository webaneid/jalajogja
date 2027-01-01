"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ORG_TYPES, type OrgType } from "@/lib/notice-options";

type Sent = {
  id: string; title: string; body: string; audience: string; targets: string[];
  important: boolean; createdAt: Date; reads: number;
};

const date = (d: Date) => new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const audienceLabel = (n: Sent) => n.audience === "all" ? "Semua organisasi"
  : n.audience === "types" ? n.targets.map((t) => `Semua ${ORG_TYPES[t as OrgType] ?? t}`).join(", ")
  : `${n.targets.length} organisasi pilihan`;

export function SentList({ items, remove }: { items: Sent[]; remove: (id: string) => Promise<unknown> }) {
  const router = useRouter();
  const [asking, setAsking] = React.useState<string | null>(null);
  if (!items.length) return <p className="text-sm text-muted-foreground">Belum ada yang dikirim.</p>;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {items.map((n) => (
        <li key={n.id} className="space-y-1 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="text-sm font-semibold">{n.title}{n.important && <span className="ml-2 text-xs font-medium text-red-600">Penting</span>}</p>
            {asking === n.id ? (
              <span className="flex items-center gap-2 text-xs">
                Hapus dari semua penerima?
                <Button size="sm" variant="destructive" onClick={async () => { await remove(n.id); setAsking(null); router.refresh(); }}>Ya</Button>
                <Button size="sm" variant="outline" onClick={() => setAsking(null)}>Batal</Button>
              </span>
            ) : (
              <button type="button" onClick={() => setAsking(n.id)} className="text-xs font-medium text-red-600 hover:underline">Hapus</button>
            )}
          </div>
          <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{n.body}</p>
          <p className="text-xs text-muted-foreground">{date(n.createdAt)} · {audienceLabel(n)} · dibaca {n.reads} akun</p>
        </li>
      ))}
    </ul>
  );
}
