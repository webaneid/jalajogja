"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { ORG_TYPES, type NoticeInput, type OrgType } from "@/lib/notice-options";

const EMPTY: NoticeInput = { title: "", body: "", target: "all", tenantIds: [], important: false, expiresOn: "" };

/** Formulir pengumuman antar-organisasi, dipakai platform dan IKPM Pusat. */
export function NoticeForm({ orgs, types, send }: {
  orgs: ComboboxOption[]; types: OrgType[];
  send: (input: NoticeInput) => Promise<{ success: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [data, setData] = React.useState(EMPTY);
  const [pending, setPending] = React.useState(false);
  const set = (patch: Partial<NoticeInput>) => setData((d) => ({ ...d, ...patch }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const res = await send(data);
      if (res.success) { toast.success("Terkirim."); setData(EMPTY); router.refresh(); }
      else toast.error(res.error ?? "Gagal mengirim.");
    } finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Combobox value={data.target} placeholder="Sasaran" searchPlaceholder="Cari..."
          onValueChange={(v) => set({ target: (v || "all") as NoticeInput["target"] })}
          options={[
            { value: "all", label: "Semua organisasi" },
            ...types.map((t) => ({ value: t, label: `Semua ${ORG_TYPES[t]}` })),
            { value: "tenants", label: "Organisasi pilihan" },
          ]} />
        {data.target === "tenants" && (
          <Combobox value="" placeholder="Tambah organisasi..." searchPlaceholder="Cari organisasi..."
            options={orgs.filter((o) => !data.tenantIds.includes(o.value))}
            onValueChange={(v) => v && set({ tenantIds: [...data.tenantIds, v] })} />
        )}
      </div>
      {data.target === "tenants" && data.tenantIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {data.tenantIds.map((id) => (
            <button key={id} type="button" onClick={() => set({ tenantIds: data.tenantIds.filter((x) => x !== id) })}
              className="flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs hover:bg-accent">
              {orgs.find((o) => o.value === id)?.label} <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
      <Input aria-label="Judul" placeholder="Judul" maxLength={150} required value={data.title} onChange={(e) => set({ title: e.target.value })} />
      <Textarea aria-label="Isi" placeholder="Isi pengumuman" maxLength={5000} required rows={5} value={data.body} onChange={(e) => set({ body: e.target.value })} />
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={data.important} onChange={(e) => set({ important: e.target.checked })} />
          Penting (tampil di atas dashboard sampai dibaca)
        </label>
        <label className="flex items-center gap-2">
          Berlaku sampai
          <Input type="date" className="w-44" value={data.expiresOn} onChange={(e) => set({ expiresOn: e.target.value })} />
        </label>
        <Button type="submit" className="ml-auto" disabled={pending}>{pending ? "Mengirim..." : "Kirim"}</Button>
      </div>
    </form>
  );
}
