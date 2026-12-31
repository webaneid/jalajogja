"use client";

import { ResponsiveTable } from "@/components/ui/responsive-table";

import { useState, useTransition } from "react";
import { DisplayOrderField } from "./display-order-field";
import { displayOrder } from "@/lib/officer-board";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaPicker } from "@/components/media/media-picker";
import { deleteHistoryAction, saveHistoryAction } from "@/app/(dashboard)/app/[tenant]/pengurus/history-actions";

type Entry = { id: string; name: string; position: string; photoUrl: string | null; sortOrder: number };
type Draft = { id?: string; name: string; position: string; photoUrl: string | null; sortOrder: number };

export function HistoryEntries({ slug, termId, entries, canManage, canAdd }: {
  slug: string; termId: string; entries: Entry[]; canManage: boolean; canAdd: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const done = (r: { success: boolean; error?: string }, message: string, after: () => void) => {
    if (!r.success) return void toast.error(r.error);
    toast.success(message);
    after();
    router.refresh();
  };
  const save = () => draft && start(async () => done(await saveHistoryAction(slug, { ...draft, termId }), "Tersimpan.", () => setDraft(null)));
  const remove = (id: string) => start(async () => done(await deleteHistoryAction(slug, id), "Dihapus.", () => setRemoving(null)));

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Pengurus lama (nama saja)</h2>
          <p className="text-xs text-muted-foreground">Untuk catatan sejarah — tidak perlu terdaftar sebagai anggota.</p>
        </div>
        {canManage && canAdd && !draft && (
          <Button type="button" variant="outline" size="sm"
            onClick={() => setDraft({ name: "", position: "", photoUrl: null, sortOrder: 1 })}>
            Tambah Nama
          </Button>
        )}
      </div>

      {draft && (
        <form className="space-y-3 rounded-lg border border-border p-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">Nama *
              <Input required maxLength={150} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">Jabatan *
              <Input required maxLength={150} placeholder="mis. Ketua Umum" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} />
            </label>
            <DisplayOrderField value={displayOrder(draft.sortOrder)} onChange={(sortOrder) => setDraft({ ...draft, sortOrder })} />
            <div className="space-y-1 text-sm">Foto (opsional)
              <div className="flex items-center gap-2">
                {draft.photoUrl && <img src={draft.photoUrl} alt="" className="h-10 w-10 rounded-full object-cover" />}
                <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>Pilih foto</Button>
                {draft.photoUrl && <Button type="button" variant="ghost" size="sm" onClick={() => setDraft({ ...draft, photoUrl: null })}>Lepas</Button>}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>Simpan</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>Batal</Button>
          </div>
        </form>
      )}

      <ResponsiveTable
        rows={entries} rowKey={(e) => e.id} empty="Belum ada nama tercatat."
        columns={[
          { key: "name", header: "Nama", card: "title", className: "min-w-56", cell: (e) => (
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-sm text-muted-foreground">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.photoUrl ? <img src={e.photoUrl} alt={e.name} className="h-full w-full object-cover" /> : e.name.charAt(0)}
              </span>
              <span className="font-medium">{e.name}</span>
            </span>
          ) },
          { key: "position", header: "Jabatan", cell: (e) => <span className="text-muted-foreground">{e.position}</span> },
          ...(canManage ? [{ key: "actions", header: "", card: "actions" as const, cell: (e: Entry) => removing === e.id ? (
            <span className="flex flex-wrap items-center justify-end gap-2 text-sm">Hapus?
              <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={() => remove(e.id)}>Ya, hapus</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(null)}>Batal</Button>
            </span>
          ) : (
            <span className="flex justify-end gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(e)}>Ubah</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(e.id)}>Hapus</Button>
            </span>
          ) }] : []),
        ]}
      />

      <MediaPicker slug={slug} open={picking} onClose={() => setPicking(false)} module="general" accept={["image/"]}
        onSelect={(media) => { setDraft((d) => d && { ...d, photoUrl: media.variants?.square ?? media.url }); setPicking(false); }} />
    </section>
  );
}
