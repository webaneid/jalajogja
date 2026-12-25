"use client";

// Lepas akun anggota (salah klaim) — dipakai admin tenant dan admin platform (docs/arsitektur-login-google.md § 9).
import { useState, useTransition } from "react";
import { Loader2, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";

type Action = (reason: string, clearPhones: boolean, newEmail?: string) => Promise<{ success: boolean; error?: string }>;

export function UnlinkAccountForm({ action, memberName, loginEmail, phones }: {
  action: Action; memberName: string; loginEmail: string; phones: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [clearPhones, setClearPhones] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done)
    return (
      <p className="text-sm text-green-700">
        Akun sudah dilepas. {newEmail
          ? "Bila itu Gmail, pemiliknya sekarang bisa Daftar dengan Google."
          : "Betulkan email anggota, lalu beri kode aktivasi."}
      </p>
    );
  if (!open)
    return (
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <Unlink className="h-4 w-4" /> Lepas akun
      </Button>
    );

  return (
    <form
      className="space-y-3 rounded-lg border border-destructive/40 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await action(reason, clearPhones, newEmail || undefined);
          if (r.success) setDone(true);
          else setError(r.error ?? "Gagal melepas akun.");
        });
      }}
    >
      <p>
        Lepas akun <span className="font-semibold">{loginEmail}</span> dari data <span className="font-semibold">{memberName}</span>?
        Pemakai akun itu langsung keluar. Data anggota tidak dihapus, tetapi akun login yang tidak dipakai untuk hal lain
        dihapus dan tidak bisa dikembalikan.
      </p>
      <label className="block space-y-1">
        <span className="font-medium">Alasan</span>
        <textarea required minLength={5} maxLength={500} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-md border border-border bg-background px-3 py-2" />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">Gmail pemilik yang benar (opsional)</span>
        <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
          className="w-full rounded-md border border-border bg-background px-3 py-2" />
      </label>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={clearPhones} onChange={(e) => setClearPhones(e.target.checked)} className="mt-0.5 h-4 w-4" />
        <span>Kosongkan juga nomor HP/WA ({phones || "tidak ada"}). Centang bila nomor itu milik orang yang salah.</span>
      </label>
      {error && <p className="text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="destructive" size="sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ya, lepas akun"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
      </div>
    </form>
  );
}
