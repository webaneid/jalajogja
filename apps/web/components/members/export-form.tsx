"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { EXPORT_AGREEMENT_TEXT, EXPORT_AGREEMENT_VERSION, type ExportGroup } from "@/lib/member-export-columns";

export function MemberExportForm({ slug, org, pc, groups }: { slug: string; org?: string; pc?: string; groups: ExportGroup[] }) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(groups.flatMap((g) => g.columns.filter((c) => c.checked).map((c) => c.key))),
  );
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function toggle(keys: string[], on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
      return next;
    });
  }

  async function download() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/members/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, org, pc, columns: [...selected], agreement: EXPORT_AGREEMENT_VERSION }),
      });
      if (!res.ok) {
        setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Export gagal.");
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "anggota.xlsx";
      link.click();
      URL.revokeObjectURL(url);
      setAgreed(false); // persetujuan berlaku untuk satu kali unduh
    } catch {
      setError("Export gagal. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => {
          const keys = group.columns.map((c) => c.key);
          const all = keys.every((k) => selected.has(k));
          return (
            <fieldset key={group.title} className="rounded-xl border border-border bg-card p-4">
              <label className="flex items-center gap-2 border-b border-border pb-2 text-sm font-semibold">
                <input type="checkbox" checked={all} onChange={(e) => toggle(keys, e.target.checked)} />
                {group.title}
              </label>
              <div className="mt-2 space-y-1.5">
                {group.columns.map((c) => (
                  <label key={c.key} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={selected.has(c.key)} onChange={(e) => toggle([c.key], e.target.checked)} />
                    {c.label}
                    {c.sensitive && <span className="rounded bg-amber-100 px-1.5 text-[10px] font-medium text-amber-800">sensitif</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>{EXPORT_AGREEMENT_TEXT} Export ini dicatat (nama akun, waktu, kolom, dan jumlah baris).</span>
      </label>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <button
        type="button"
        onClick={download}
        disabled={busy || !agreed || selected.size === 0}
        className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        <Download className="h-4 w-4" />
        {busy ? "Menyiapkan…" : `Unduh XLSX (${selected.size} kolom)`}
      </button>
    </div>
  );
}
