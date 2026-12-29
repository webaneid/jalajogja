"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import { termEndDate } from "@/lib/officer-term";
import {
  activateTermAction, closeTermAction, deleteDraftTermAction, saveTermAction,
} from "@/app/(dashboard)/app/[tenant]/pengurus/periode/actions";

type Term = { id: string; name: string; startDate: string; endDate: string | null; status: "draft" | "active" | "closed" };

const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const primary = "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60";
const outline = "rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted/40 disabled:opacity-60";

const CONFIRM = {
  activate: "Periode aktif sekarang akan menjadi Selesai. Peran dashboard di periode ini langsung diterapkan.",
  close: "Periode ini menjadi Selesai dan tidak bisa diubah atau diaktifkan lagi. Pastikan periode berikutnya sudah siap.",
  delete: "Draf beserta divisi dan pengurus di dalamnya dihapus permanen.",
};

export function TermForm({ slug, term, sources = [], years }: {
  slug: string; term?: Term; sources?: { id: string; name: string }[]; years: number | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(term?.name ?? "");
  const [startDate, setStartDate] = useState(term?.startDate ?? "");
  const [endDate, setEndDate] = useState(term?.endDate ?? "");
  const [copyFromId, setCopyFromId] = useState("");
  const [asking, setAsking] = useState<keyof typeof CONFIRM | null>(null);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const closed = term?.status === "closed";

  function changeStart(value: string) {
    setStartDate(value);
    if (!term && years) setEndDate(termEndDate(value, years));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveTermAction(slug, { id: term?.id, name, startDate, endDate: endDate || null, copyFromId: copyFromId || null });
      if (!res.success) return setMessage({ text: res.error, error: true });
      if (term) setMessage({ text: "Tersimpan." });
      else router.push(`/app/${slug}/pengurus?term=${res.id}`);
    });
  }

  function run(kind: keyof typeof CONFIRM) {
    setAsking(null);
    startTransition(async () => {
      if (!term) return;
      if (kind === "activate") {
        const res = await activateTermAction(slug, term.id);
        setMessage(res.success ? { text: res.summary } : { text: res.error, error: true });
      } else {
        const res = await (kind === "close" ? closeTermAction : deleteDraftTermAction)(slug, term.id);
        if (!res.success) return setMessage({ text: res.error, error: true });
        if (kind === "delete") return router.push(`/app/${slug}/pengurus/periode`);
      }
      router.refresh();
    });
  }

  return (
    <div className="max-w-xl space-y-5">
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs text-muted-foreground">Nama periode *</label>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Periode 2027–2029" disabled={closed} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Mulai *</label>
            <input type="date" className={inputCls} value={startDate} onChange={(e) => changeStart(e.target.value)} disabled={closed} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Selesai</label>
            <input type="date" className={inputCls} value={endDate} onChange={(e) => setEndDate(e.target.value)} disabled={closed} />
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
        {!closed && (
          <button type="submit" className={primary} disabled={pending || !name.trim() || !startDate}>
            {term ? "Simpan" : "Buat periode (Draf)"}
          </button>
        )}
      </form>

      {message && <p className={`text-sm ${message.error ? "text-destructive" : "text-green-700"}`}>{message.text}</p>}

      {term && !closed && (
        <div className="space-y-3 border-t border-border pt-4">
          {asking ? (
            <>
              <p className="text-sm">{CONFIRM[asking]}</p>
              {asking === "activate" && term.startDate > new Date().toLocaleDateString("en-CA") && (
                <p className="text-sm text-amber-700">
                  Tanggal mulainya masih di depan. Staf (dan anggota bila penegakan akses menyala) tidak bisa masuk sampai tanggal itu.
                </p>
              )}
              <div className="flex gap-2">
                <button type="button" className={primary} disabled={pending} onClick={() => run(asking)}>Ya, lanjutkan</button>
                <button type="button" className={outline} onClick={() => setAsking(null)}>Batal</button>
              </div>
            </>
          ) : term.status === "draft" ? (
            <div className="flex gap-2">
              <button type="button" className={primary} disabled={pending} onClick={() => setAsking("activate")}>Aktifkan periode</button>
              <button type="button" className={outline} disabled={pending} onClick={() => setAsking("delete")}>Hapus draf</button>
            </div>
          ) : (
            <button type="button" className={outline} disabled={pending} onClick={() => setAsking("close")}>Tutup periode</button>
          )}
        </div>
      )}
    </div>
  );
}
