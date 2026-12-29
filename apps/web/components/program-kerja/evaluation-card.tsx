"use client";

// Di halaman program: catatan rapat, tunda/batalkan, dan menautkan kegiatan yang sudah ada.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import {
  addEvaluationAction, deleteEvaluationAction, linkActivityAction, setProgramStateAction, unlinkActivityAction,
} from "@/app/(dashboard)/app/[tenant]/program-kerja/actions";

export type EvaluationNote = { id: string; date: string; note: string; followUp: string | null; actorName: string; removable: boolean };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return [pending, (action: () => Promise<{ success: boolean; error?: string }>, done: string, then?: () => void) => start(async () => {
    const res = await action();
    if (!res.success) { toast.error(res.error ?? "Gagal."); return; }
    toast.success(done);
    then?.();
    router.refresh();
  })] as const;
}

export function EvaluationNotes({ slug, programId, notes, canAdd }: {
  slug: string; programId: string; notes: EvaluationNote[]; canAdd: boolean;
}) {
  const [pending, run] = useRun();
  const [data, setData] = useState({ meetingDate: "", note: "", followUp: "" });
  const [asking, setAsking] = useState("");
  if (!canAdd && !notes.length) return null;

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 md:p-5">
      <h2 className="font-semibold">Catatan Evaluasi Rapat</h2>
      {canAdd && (
        <div className="space-y-2">
          <label className="block text-sm">
            <span className="font-medium">Tanggal rapat</span>
            <Input type="date" className="mt-1 sm:max-w-56" value={data.meetingDate} onChange={(e) => setData({ ...data, meetingDate: e.target.value })} />
          </label>
          <Textarea rows={2} maxLength={3000} aria-label="Catatan evaluasi" placeholder="Catatan evaluasi (wajib)"
            value={data.note} onChange={(e) => setData({ ...data, note: e.target.value })} />
          <Textarea rows={2} maxLength={2000} aria-label="Tindak lanjut" placeholder="Tindak lanjut (boleh kosong)"
            value={data.followUp} onChange={(e) => setData({ ...data, followUp: e.target.value })} />
          <Button disabled={pending} onClick={() => run(() => addEvaluationAction(slug, programId, data), "Catatan disimpan",
            () => setData({ meetingDate: "", note: "", followUp: "" }))}>Tambah catatan</Button>
        </div>
      )}
      <ul className="space-y-3 text-sm">
        {notes.map((n) => (
          <li key={n.id} className="flex items-start gap-2 border-t border-border pt-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Rapat {n.date} · {n.actorName}</p>
              <p className="whitespace-pre-line break-words">{n.note}</p>
              {n.followUp && <p className="whitespace-pre-line break-words text-muted-foreground">Tindak lanjut: {n.followUp}</p>}
            </div>
            {n.removable && (asking === n.id ? (
              <span className="flex shrink-0 gap-2">
                <button type="button" disabled={pending} className="font-medium text-destructive underline"
                  onClick={() => run(() => deleteEvaluationAction(slug, programId, n.id), "Catatan dihapus")}>Hapus</button>
                <button type="button" className="underline" onClick={() => setAsking("")}>Batal</button>
              </span>
            ) : (
              <button type="button" aria-label="Hapus catatan" onClick={() => setAsking(n.id)}>
                <X className="size-4 text-muted-foreground" />
              </button>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StateControls({ slug, programId, stopped }: { slug: string; programId: string; stopped: boolean }) {
  const [pending, run] = useRun();
  const [reason, setReason] = useState("");
  const set = (action: "postpone" | "cancel" | "resume", done: string) =>
    run(() => setProgramStateAction(slug, programId, action, reason), done, () => setReason(""));

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 md:p-5">
      <h2 className="font-semibold">Tunda atau Batalkan</h2>
      <Textarea rows={2} maxLength={1000} aria-label="Alasan" value={reason} onChange={(e) => setReason(e.target.value)}
        placeholder={stopped ? "Catatan (boleh kosong)" : "Alasan (wajib)"} />
      <div className="flex flex-wrap gap-2">
        {stopped ? <Button variant="outline" disabled={pending} onClick={() => set("resume", "Program dilanjutkan")}>Lanjutkan program</Button> : (
          <>
            <Button variant="outline" disabled={pending} onClick={() => set("postpone", "Program ditunda")}>Tunda</Button>
            <Button variant="outline" disabled={pending} onClick={() => set("cancel", "Program dibatalkan")}>Batalkan</Button>
          </>
        )}
      </div>
    </section>
  );
}

export function LinkActivities({ slug, programId, candidates, linked }: {
  slug: string; programId: string; candidates: { value: string; label: string }[]; linked: { id: string; title: string }[];
}) {
  const [pending, run] = useRun();
  const [asking, setAsking] = useState("");
  if (!candidates.length && !linked.length) return null;

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 md:p-5">
      <div>
        <h2 className="font-semibold">Kegiatan yang Sudah Ada</h2>
        <p className="text-xs text-muted-foreground">Kegiatan yang sudah diisi di Laporan Tahunan bisa ditautkan ke program ini.</p>
      </div>
      {candidates.length > 0 && (
        <Combobox value="" placeholder="Tautkan kegiatan..." disabled={pending} options={candidates}
          onValueChange={(v) => v && run(() => linkActivityAction(slug, programId, v), "Kegiatan ditautkan")} />
      )}
      {linked.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate">{a.title}</span>
          {asking === a.id ? (
            <span className="flex shrink-0 flex-wrap items-center gap-2">
              <span>Capaian target, kendala, dan realisasi ikut terhapus.</span>
              <button type="button" disabled={pending} className="font-medium text-destructive underline"
                onClick={() => run(() => unlinkActivityAction(slug, programId, a.id), "Tautan dilepas", () => setAsking(""))}>Ya, lepas</button>
              <button type="button" className="underline" onClick={() => setAsking("")}>Batal</button>
            </span>
          ) : (
            <button type="button" className="shrink-0 text-muted-foreground underline" onClick={() => setAsking(a.id)}>Lepas tautan</button>
          )}
        </div>
      ))}
    </section>
  );
}
