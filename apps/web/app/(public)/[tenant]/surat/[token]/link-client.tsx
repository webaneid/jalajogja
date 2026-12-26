"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeByLinkAction, unlockLetterAction } from "./actions";

const inputCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";
const btnCls = "w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60";

export function UnlockForm({ slug, token }: { slug: string; token: string }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      start(async () => {
        const r = await unlockLetterAction(slug, token, pin);
        if (r.ok) router.refresh(); else setError(r.error);
      });
    }}>
      <label className="block text-sm">4 digit terakhir nomor HP Anda
        <input className={`${inputCls} mt-1 text-center tracking-[0.5em]`} inputMode="numeric" maxLength={4}
          value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} autoFocus />
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button className={btnCls} disabled={pending || pin.length !== 4}>Buka Surat</button>
    </form>
  );
}

export function DoneForm({ slug, token }: { slug: string; token: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <textarea className={inputCls} rows={2} maxLength={1000} placeholder="Catatan hasil tindak lanjut (opsional)"
        value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button type="button" className={btnCls} disabled={pending} onClick={() => start(async () => {
        const r = await completeByLinkAction(slug, token, note);
        if (r.ok) router.refresh(); else setError(r.error);
      })}>Tandai Selesai</button>
    </div>
  );
}
