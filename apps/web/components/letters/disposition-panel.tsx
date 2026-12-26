"use client";

// Disposisi (surat masuk) / kirim surat (keluar, nota): pilih penerima, jenis, instruksi, dan kanal notifikasi.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import {
  addDispositionsAction, completeDispositionAction, removeDispositionAction, resendDispositionAction,
  type DispositionInput,
} from "@/app/(dashboard)/app/[tenant]/letters/disposition-actions";

export type DispositionRow = {
  id: string; name: string; kind: "tindak_lanjut" | "pemberitahuan"; instruction: string | null;
  dueDate: string | null; channel: string; notified: boolean; done: boolean; doneNote: string | null;
  url: string | null; isMine: boolean;
};

const KIND = { tindak_lanjut: "Tindak lanjut", pemberitahuan: "Pemberitahuan" } as const;
const CHANNEL: Record<string, string> = { none: "Tanpa notifikasi", whatsapp: "WhatsApp", email: "Email" };
const inputCls = "w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const btnCls = "rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted/40 disabled:opacity-60";

export function DispositionPanel({ slug, letterId, rows, canManage, incoming }: {
  slug: string; letterId: string; rows: DispositionRow[]; canManage: boolean; incoming: boolean;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<{ value: string; label: string }[]>([]);
  const [items, setItems] = useState<(DispositionInput & { name: string })[]>([]);
  const [channel, setChannel] = useState<DispositionInput["channel"]>("none");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function search(q: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const res = await fetch(`/api/ref/tenant-members?${new URLSearchParams({ slug, search: q, status: "active" })}`);
      const data = res.ok ? (await res.json()) as { items: { id: string; name: string }[] } : { items: [] };
      setOptions(data.items.map((m) => ({ value: m.id, label: m.name })));
    }, 300);
  }

  function pick(id: string) {
    const name = options.find((o) => o.value === id)?.label;
    if (!name || items.some((i) => i.memberId === id)) return;
    setItems((x) => [...x, { memberId: id, name, kind: incoming ? "tindak_lanjut" : "pemberitahuan", channel }]);
  }

  const patch = (id: string, v: Partial<DispositionInput>) =>
    setItems((x) => x.map((i) => (i.memberId === id ? { ...i, ...v } : i)));

  function run(fn: () => Promise<{ success: boolean; error?: string; message?: string }>, after?: () => void) {
    setError(""); setMessage("");
    start(async () => {
      const r = await fn();
      if (!r.success) { setError(r.error ?? "Gagal."); return; }
      setMessage(r.message ?? "");
      after?.();
      router.refresh();
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">{incoming ? "Disposisi" : "Kirim ke Anggota / Pengurus"}</h2>

      {rows.length > 0 && (
        <ul className="rounded-lg border border-border divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="px-3 py-2 text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{r.name}</span>
                <span className="text-xs text-muted-foreground">
                  {KIND[r.kind]} · {CHANNEL[r.channel]}{r.channel !== "none" && !r.notified ? " (gagal kirim)" : ""}
                  {r.kind === "tindak_lanjut" ? (r.done ? " · Selesai" : " · Belum selesai") : ""}
                </span>
              </div>
              {r.instruction && <p className="text-muted-foreground">{r.instruction}</p>}
              {r.dueDate && <p className="text-xs text-muted-foreground">Batas: {r.dueDate}</p>}
              {r.doneNote && <p className="text-xs text-green-700">Hasil: {r.doneNote}</p>}
              <div className="flex flex-wrap gap-2">
                {r.url && (
                  <button type="button" className={btnCls}
                    onClick={() => navigator.clipboard.writeText(r.url!).then(() => setMessage("Tautan disalin."))}>Salin tautan</button>
                )}
                {canManage && (
                  <>
                    <button type="button" className={btnCls} disabled={pending}
                      onClick={() => run(() => resendDispositionAction(slug, letterId, r.id))}>Kirim ulang</button>
                    <button type="button" className={btnCls} disabled={pending}
                      onClick={() => confirm(`Cabut ${r.name}?`) && run(() => removeDispositionAction(slug, letterId, r.id))}>Cabut</button>
                  </>
                )}
                {r.kind === "tindak_lanjut" && !r.done && (canManage || r.isMine) && (
                  <button type="button" className={btnCls} disabled={pending} onClick={() => {
                    const note = prompt("Catatan hasil tindak lanjut (boleh kosong):");
                    if (note !== null) run(() => completeDispositionAction(slug, letterId, r.id, note));
                  }}>Tandai selesai</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <div className="rounded-lg border border-border p-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
            <Combobox options={options} value="" onValueChange={pick} onSearchChange={search}
              placeholder="Tambah penerima…" searchPlaceholder="Ketik nama…" emptyText="Ketik nama anggota." />
            <select className={inputCls} value={channel} onChange={(e) => {
              const c = e.target.value as DispositionInput["channel"];
              setChannel(c); setItems((x) => x.map((i) => ({ ...i, channel: c })));
            }}>
              <option value="none">Tanpa notifikasi</option>
              <option value="whatsapp">Notifikasi WhatsApp</option>
              <option value="email">Notifikasi Email</option>
            </select>
          </div>
          {items.map((i) => (
            <div key={i.memberId} className="rounded-md border border-border p-2 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{i.name}</span>
                <button type="button" className={btnCls}
                  onClick={() => setItems((x) => x.filter((y) => y.memberId !== i.memberId))}>Hapus</button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <select className={inputCls} value={i.kind}
                  onChange={(e) => patch(i.memberId, { kind: e.target.value as DispositionInput["kind"] })}>
                  <option value="tindak_lanjut">Tindak lanjut</option>
                  <option value="pemberitahuan">Pemberitahuan</option>
                </select>
                <input type="date" className={inputCls} value={i.dueDate ?? ""} aria-label="Batas waktu"
                  onChange={(e) => patch(i.memberId, { dueDate: e.target.value })} />
              </div>
              <input className={inputCls} maxLength={1000} placeholder="Instruksi, mis. buat laporan keuangan"
                value={i.instruction ?? ""} onChange={(e) => patch(i.memberId, { instruction: e.target.value })} />
            </div>
          ))}
          {items.length > 0 && (
            <button type="button" disabled={pending}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
              onClick={() => run(() => addDispositionsAction(slug, letterId, items), () => setItems([]))}>
              {pending ? "Menyimpan…" : channel === "none" ? "Simpan" : "Simpan & Kirim"}
            </button>
          )}
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
