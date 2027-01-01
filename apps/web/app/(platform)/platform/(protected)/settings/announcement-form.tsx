"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { OrgTargetPicker } from "@/components/announcements/org-target-picker";
import { orgTargetLabel, type OrgTarget } from "@/lib/org-audience";
import { deletePlatformAnnouncementAction, sendPlatformAnnouncementAction } from "../actions";

const EMPTY = { title: "", body: "", urgent: false, expiresOn: "", target: "all" as OrgTarget["target"], tenantIds: [] as string[] };
type Sent = { id: string; title: string; source: string | null; publishedAt: Date | null; reads: number };

export function PlatformAnnouncementForm({ sent }: { sent: Sent[] }) {
  const router = useRouter();
  const [data, setData] = React.useState(EMPTY);
  const [pending, setPending] = React.useState(false);
  const [asking, setAsking] = React.useState<string | null>(null);
  const set = (patch: Partial<typeof EMPTY>) => setData((d) => ({ ...d, ...patch }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const res = await sendPlatformAnnouncementAction(data);
      if (res.success) { toast.success("Terkirim."); setData(EMPTY); router.refresh(); }
      else toast.error("error" in res ? res.error : "Gagal mengirim.");
    } finally { setPending(false); }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="max-w-xl space-y-3">
        <OrgTargetPicker value={data} onChange={(v) => set(v)} types={["pusat", "cabang", "forum", "marhalah"]} orgs={[]} />
        <Input aria-label="Judul" placeholder="Judul" required maxLength={200} value={data.title} onChange={(e) => set({ title: e.target.value })} />
        <Textarea aria-label="Isi" placeholder="Isi pengumuman" required maxLength={5000} rows={4} value={data.body} onChange={(e) => set({ body: e.target.value })} />
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={data.urgent} onChange={(e) => set({ urgent: e.target.checked })} /> Urgent (popup)
          </label>
          <label className="flex items-center gap-2">
            Berlaku sampai <Input type="date" className="w-44" value={data.expiresOn} onChange={(e) => set({ expiresOn: e.target.value })} />
          </label>
          <Button type="submit" className="ml-auto" disabled={pending}>{pending ? "Mengirim..." : "Kirim"}</Button>
        </div>
      </form>
      {sent.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {sent.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <span>
                <span className="font-medium">{n.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {n.publishedAt ? new Date(n.publishedAt).toLocaleDateString("id-ID") : ""} · {orgTargetLabel(n.source ?? "")} · dibaca {n.reads} akun
                </span>
              </span>
              {asking === n.id ? (
                <span className="flex items-center gap-2 text-xs">
                  Hapus?
                  <Button size="sm" variant="destructive" onClick={async () => { await deletePlatformAnnouncementAction(n.id); setAsking(null); router.refresh(); }}>Ya</Button>
                  <Button size="sm" variant="outline" onClick={() => setAsking(null)}>Batal</Button>
                </span>
              ) : (
                <button type="button" onClick={() => setAsking(n.id)} className="text-xs font-medium text-red-600 hover:underline">Hapus</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
