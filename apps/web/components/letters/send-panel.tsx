"use client";

// Kirim surat keluar ke organisasi lain + status diterima per organisasi.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combobox } from "@/components/ui/combobox";
import { sendLetterAction } from "@/app/(dashboard)/app/[tenant]/letters/send-actions";
import type { Delivery } from "@/lib/letter-send.server";

const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

export function SendPanel({ slug, letterId, targets, deliveries, canSend, suggested }: {
  slug: string; letterId: string; targets: { value: string; label: string }[]; deliveries: Delivery[]; canSend: boolean; suggested: string[];
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(suggested);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const label = (id: string) => targets.find((t) => t.value === id)?.label ?? id;

  function send() {
    setError(""); setMessage("");
    if (!confirm(`Kirim surat ini ke ${picked.map(label).join(", ")}?`)) return;
    start(async () => {
      const r = await sendLetterAction(slug, letterId, picked);
      if (!r.success) { setError(r.error); return; }
      setMessage(r.message);
      setPicked([]);
      router.refresh();
    });
  }

  if (!canSend && !deliveries.length) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Kirim ke Organisasi</h2>
      {deliveries.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border text-sm">
          {deliveries.map((d) => (
            <li key={d.slug} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="font-medium">{d.name}</span>
              <span className={`text-xs ${d.state === "accepted" ? "text-green-700" : "text-muted-foreground"}`}>
                {d.state === "accepted"
                  ? `Diterima${d.by ? ` oleh ${d.by}` : ""}${d.at ? ` · ${when(d.at)}` : ""}`
                  : d.state === "pending" ? "Terkirim, menunggu diterima" : "Salinan sudah tidak ada di penerima"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canSend && (
        <div className="space-y-2 rounded-lg border border-border p-3">
          <Combobox options={targets.filter((t) => !picked.includes(t.value))} value=""
            onValueChange={(v) => v && setPicked((x) => [...x, v])}
            placeholder="Pilih organisasi tujuan…" searchPlaceholder="Cari organisasi…" className="w-full" />
          {picked.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {picked.map((id) => (
                <button key={id} type="button" onClick={() => setPicked((x) => x.filter((y) => y !== id))}
                  className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">{label(id)} ✕</button>
              ))}
            </div>
          )}
          <button type="button" disabled={pending || !picked.length} onClick={send}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
            {pending ? "Mengirim…" : "Kirim"}
          </button>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </section>
  );
}
