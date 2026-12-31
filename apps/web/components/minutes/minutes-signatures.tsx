"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MinutesSignRole } from "@jalajogja/db";
import { cancelSignaturesAction, shareLinkAction, signLinkAction } from "@/app/(dashboard)/app/[tenant]/notulensi/actions";

export type SignerState = { role: MinutesSignRole; label: string; name: string; signedAt: string | null; hasAccount: boolean };

export function MinutesSignatures({ slug, id, editable, signers }: { slug: string; id: string; editable: boolean; signers: SignerState[] }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [link, setLink] = useState("");
  const [pending, start] = useTransition();
  const anySigned = signers.some((s) => s.signedAt);

  const copy = (role?: MinutesSignRole) => start(async () => {
    const res = role ? await signLinkAction(slug, id, role) : await shareLinkAction(slug, id);
    if (!res.success) { toast.error(res.error); return; }
    const url = `${window.location.origin}${res.path}`;
    setLink(url);
    try { await navigator.clipboard.writeText(url); toast.success("Tautan disalin."); } catch { /* tautan tetap tampil */ }
  });
  const cancel = () => start(async () => {
    const res = await cancelSignaturesAction(slug, id);
    if (!res.success) { toast.error(res.error); return; }
    setAsking(false); setLink(""); router.refresh();
  });

  return (
    <section className="space-y-3 rounded-lg border border-border p-4">
      <div>
        <h2 className="font-semibold">Tanda Tangan</h2>
        <p className="text-xs text-muted-foreground">
          Salin tautan lalu kirim ke orangnya. Ia masuk dengan akunnya sendiri, membaca, lalu menandatangani.
        </p>
      </div>
      {signers.map((s) => (
        <div key={s.role} className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium">{s.name} <span className="font-normal text-muted-foreground">— {s.label}</span></p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              {s.signedAt ? <><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Ditandatangani {s.signedAt}</>
                : s.hasAccount ? <><Clock className="h-3.5 w-3.5" /> Belum ditandatangani</>
                : "Belum punya akun yang aktif (atau bukan pengurus periode ini), jadi belum bisa menandatangani."}
            </p>
          </div>
          {editable && !s.signedAt && s.hasAccount && (
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => copy(s.role)}>
              <Copy className="mr-1 h-4 w-4" /> Salin tautan
            </Button>
          )}
        </div>
      ))}
      {editable && signers.every((s) => s.signedAt) && (
        <div className="space-y-1 border-t border-border pt-3">
          <Button type="button" size="sm" disabled={pending} onClick={() => copy()}>
            <Copy className="mr-1 h-4 w-4" /> Salin tautan bagikan
          </Button>
          <p className="text-xs text-muted-foreground">Siapa pun yang memegang tautan ini bisa membaca dan mengunduh notulen, tanpa masuk.</p>
        </div>
      )}
      {link && <p className="break-all rounded bg-muted/40 p-2 text-xs">{link}</p>}
      {anySigned && (
        <div className="space-y-2 border-t border-border pt-3 text-sm">
          <p className="text-muted-foreground">Isi notulen terkunci karena sudah ada tanda tangan.</p>
          {editable && (asking ? (
            <p className="flex flex-wrap items-center gap-2">
              Semua tanda tangan dihapus; QR lama dan tautan bagikan menjadi tidak berlaku.
              <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={cancel}>Ya, batalkan</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(false)}>Tidak</Button>
            </p>
          ) : <Button type="button" variant="outline" size="sm" onClick={() => setAsking(true)}>Batalkan tanda tangan untuk mengubah</Button>)}
        </div>
      )}
    </section>
  );
}
