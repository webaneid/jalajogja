"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LetterScan } from "@/lib/letter-scan";

export function ScanPanel({ slug, letterId, scans, canWrite, title = "Berkas Surat Asli" }: {
  slug: string; letterId: string; scans: LetterScan[]; canWrite: boolean; title?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = `/api/letters/${letterId}/attachments?slug=${encodeURIComponent(slug)}`;

  async function send(url: string, init: RequestInit) {
    setBusy(true); setError("");
    const res = await fetch(url, init).catch(() => null);
    if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? "Gagal.");
    else router.refresh();
    setBusy(false);
  }

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium">{title}</h2>
      {scans.length === 0 && <p className="text-sm text-muted-foreground">Belum ada berkas.</p>}
      <ul className="space-y-1 text-sm">
        {scans.map((s, i) => (
          <li key={s.key} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
            <a href={`${base}&i=${i}`} target="_blank" rel="noopener noreferrer" className="truncate text-primary underline underline-offset-2">{s.name}</a>
            <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
              {Math.max(1, Math.round(s.size / 1024))} KB
              {canWrite && (
                <button type="button" disabled={busy} className="hover:text-destructive"
                  onClick={() => confirm(`Hapus berkas "${s.name}"?`) && send(`${base}&key=${encodeURIComponent(s.key)}`, { method: "DELETE" })}>Hapus</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {canWrite && (
        <label className="block text-xs text-muted-foreground">
          Unggah scan (PDF, JPG, atau PNG, maks. 5 MB)
          <input type="file" accept="application/pdf,image/jpeg,image/png" disabled={busy} className="mt-1 block text-sm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const form = new FormData();
              form.set("file", file);
              void send(base, { method: "POST", body: form });
            }} />
        </label>
      )}
      {busy && <p className="text-xs text-muted-foreground">Memproses…</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
