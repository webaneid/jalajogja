"use client";

// Akun login anggota: admin hanya menerbitkan kode, anggota membuat password sendiri (ADR-0006).
import { useState, useTransition } from "react";
import { KeyRound, Send, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { issueActivationCodeAction } from "@/app/(dashboard)/app/[tenant]/members/actions";

export function ActivationSection({ slug, memberId, hasAccount }: { slug: string; memberId: string; hasAccount: boolean }) {
  const [result, setResult] = useState<{ code?: string; url?: string; sentTo?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();

  const issue = (delivery: "send" | "show") => start(async () => {
    setResult(null);
    const r = await issueActivationCodeAction(slug, memberId, delivery);
    setResult(r.success ? r : { error: r.error });
  });

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="h-4 w-4" /> {hasAccount ? "Reset password" : "Aktifkan akun login"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Buat kode sekali pakai. Anggota sendiri yang menentukan passwordnya. Kode baru membatalkan kode sebelumnya.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" onClick={() => issue("send")} disabled={pending} className="gap-1.5">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Kirim ke anggota
        </Button>
        {!hasAccount && (
          <Button type="button" variant="outline" onClick={() => issue("show")} disabled={pending} className="gap-1.5">
            <Eye className="h-4 w-4" /> Tampilkan kode
          </Button>
        )}
      </div>
      {result?.error && <p className="mt-3 text-sm text-destructive">{result.error}</p>}
      {result?.sentTo && <p className="mt-3 text-sm text-green-700">Kode terkirim lewat {result.sentTo}.</p>}
      {result?.code && (
        <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <p>Kode: <span className="font-mono text-lg font-bold tracking-widest">{result.code}</span></p>
          <p className="mt-1 break-all">Alamat: {result.url}</p>
          <p className="mt-1 text-xs text-muted-foreground">Hanya tampil sekali. Berikan langsung kepada anggota yang bersangkutan.</p>
        </div>
      )}
    </section>
  );
}
