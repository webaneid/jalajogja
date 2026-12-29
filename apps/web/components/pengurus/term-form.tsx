"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import { termEndDate } from "@/lib/officer-term";
import { covers, todayWib } from "@/lib/term-dates";
import {
  deleteDraftTermAction, saveTermAction,
} from "@/app/(dashboard)/app/[tenant]/pengurus/periode/actions";

type Term = { id: string; name: string; startDate: string; endDate: string | null; status: "draft" | "active" | "closed" };

const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const primary = "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60";
const outline = "rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted/40 disabled:opacity-60";

export function TermForm({ slug, term, sources = [], years }: {
  slug: string; term?: Term; sources?: { id: string; name: string }[]; years: number | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(term?.name ?? "");
  const [startDate, setStartDate] = useState(term?.startDate ?? "");
  const [endDate, setEndDate] = useState(term?.endDate ?? "");
  const [copyFromId, setCopyFromId] = useState("");
  const [asking, setAsking] = useState<"save" | "delete" | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const active = term?.status === "active";
  // Tanggal menentukan status: beri tahu sebelum menyimpan bila keberlakuan hari ini berubah
  const willBeActive = !!startDate && !!endDate && covers({ startDate, endDate }, todayWib());
  const changes = !!startDate && !!endDate && active !== willBeActive;

  function changeStart(value: string) {
    setStartDate(value);
    if (!term && years) setEndDate(termEndDate(value, years));
  }

  function submit() {
    setAsking(null);
    startTransition(async () => {
      const res = await saveTermAction(slug, { id: term?.id, name, startDate, endDate: endDate || null, copyFromId: copyFromId || null });
      if (!res.success) return setMessage({ text: res.error, error: true });
      if (!term) return router.push(`/app/${slug}/pengurus?term=${res.id}`);
      setMessage({ text: "Tersimpan." });
      router.refresh();
    });
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (changes) return setAsking("save");
    submit();
  }

  function remove() {
    setAsking(null);
    startTransition(async () => {
      if (!term) return;
      const res = await deleteDraftTermAction(slug, term.id);
      if (!res.success) return setMessage({ text: res.error, error: true });
      router.push(`/app/${slug}/pengurus/periode`);
    });
  }

  return (
    <div className="max-w-xl space-y-5">
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Nama periode *</label>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Periode 2027–2029" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Mulai *</label>
            <input type="date" className={inputCls} value={startDate} onChange={(e) => changeStart(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Selesai *</label>
            <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        {!term && sources.length > 0 && (
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Salin divisi dari</label>
            <Combobox
              options={sources.map((s) => ({ value: s.id, label: s.name }))}
              value={copyFromId}
              onValueChange={setCopyFromId}
              placeholder="Tidak disalin"
              clearable
            />
          </div>
        )}
        <button type="submit" className={primary} disabled={pending || !name.trim() || !startDate || !endDate}>
            {term ? "Simpan" : "Buat periode"}
        </button>
      </form>

      {message && <p className={`text-sm ${message.error ? "text-destructive" : "text-green-700"}`}>{message.text}</p>}

      <p className="text-xs text-muted-foreground">
        Status mengikuti tanggal: periode yang memuat hari ini berlaku otomatis, yang sudah lewat menjadi arsip.
      </p>

      {asking === "save" && (
        <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="text-sm text-amber-800">
            {willBeActive
              ? "Dengan tanggal ini periode langsung berlaku hari ini: peran dashboard diterapkan dan undangan dikirim."
              : "Dengan tanggal ini periode tidak lagi berlaku hari ini: akses dan jabatan di dalamnya berhenti."}
          </p>
          <div className="flex gap-2">
            <button type="button" className={primary} disabled={pending} onClick={submit}>Ya, simpan</button>
            <button type="button" className={outline} onClick={() => setAsking(null)}>Batal</button>
          </div>
        </div>
      )}

      {term && !active && (
        <div className="space-y-3 border-t border-border pt-4">
          {asking === "delete" ? (
            <>
              <p className="text-sm">
                {term.status === "draft" ? "Periode beserta divisi dan pengurus di dalamnya dihapus permanen." : "Arsip kosong ini dihapus permanen."}
              </p>
              <div className="flex gap-2">
                <button type="button" className={primary} disabled={pending} onClick={remove}>Ya, hapus</button>
                <button type="button" className={outline} onClick={() => setAsking(null)}>Batal</button>
              </div>
            </>
          ) : (
            <button type="button" className={outline} disabled={pending} onClick={() => setAsking("delete")}>Hapus periode</button>
          )}
        </div>
      )}
    </div>
  );
}
