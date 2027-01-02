"use client";

// Kirim dokumen ke tenant (hanya IKPM Pusat).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { OrgMultiPicker, type OrgPick } from "@/components/ui/org-multi-picker";
import { sendDocumentAction } from "@/app/(dashboard)/app/[tenant]/dokumen/send-actions";

export function DokumenSendPanel({ slug, documentId, options, initial, recipients }: {
  slug: string; documentId: string; options: { value: string; label: string }[]; initial: OrgPick;
  recipients: { name: string; public: boolean; outdated: boolean }[];
}) {
  const router = useRouter();
  const [pick, setPick] = useState(initial);
  const [locked, setLocked] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function send() {
    setError(""); setMessage("");
    const count = pick.all ? options.length : pick.ids.length;
    if (!confirm(`Kirim dokumen ini ke ${count} tenant?`)) return;
    start(async () => {
      const r = await sendDocumentAction(slug, documentId, pick, locked);
      if (!r.success) { setError(r.error); return; }
      setMessage(r.message);
      router.refresh();
    });
  }

  return (
    <section className="space-y-3 rounded-lg border border-border p-4">
      <h2 className="text-sm font-semibold">Kirim ke Tenant</h2>
      <OrgMultiPicker value={pick} onChange={setPick} options={options} />
      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} className="rounded border-input" />
        Hanya untuk internal (tenant tidak bisa memublikasikan)
      </label>
      <button type="button" disabled={pending || (!pick.all && !pick.ids.length)} onClick={send}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">
        {pending ? "Mengirim…" : "Kirim"}
      </button>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
      {recipients.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer">Sudah diterima {recipients.length} tenant</summary>
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
            {recipients.map((r) => (
              <li key={r.name} className="flex justify-between gap-2 px-3 py-1.5">
                <span>{r.name}</span>
                <span className="text-xs text-muted-foreground">
                  {[r.outdated && "versi lama", r.public ? "dipublikasikan" : "internal"].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
