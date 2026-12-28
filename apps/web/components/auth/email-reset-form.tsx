"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Minta tautan reset password lewat email. Jawabannya sama untuk email terdaftar maupun tidak. */
export function EmailResetForm({ redirectTo }: { redirectTo: string }) {
  const [email, setEmail] = useState("");
  const [sent,  setSent]  = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start]  = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      try {
        const res = await fetch("/api/auth/request-password-reset", {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ email: email.trim(), redirectTo }),
        });
        if (res.ok) setSent(true);
        else setError(res.status === 429
          ? "Terlalu banyak permintaan. Cek email Anda, atau coba lagi 15 menit lagi."
          : "Gagal mengirim email reset. Coba lagi beberapa saat.");
      } catch {
        setError("Terjadi kesalahan. Coba lagi.");
      }
    });
  }

  if (sent) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Kalau email <strong>{email}</strong> terdaftar, kami sudah kirim tautan reset
        password ke sana. Cek inbox (dan folder spam) — tautan berlaku 1 jam.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="reset-email">Email</Label>
        <Input id="reset-email" type="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required autoFocus />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Mengirim...</> : "Kirim Tautan Reset"}
      </Button>
    </form>
  );
}
