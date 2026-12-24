"use client";

import { useState, useTransition } from "react";
import { redeemActivationCodeAction } from "./actions";

const input = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export function ActivationForm({ slug, linkId }: { slug: string; linkId: string }) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) { setError("Konfirmasi password tidak cocok."); return; }
    start(async () => {
      const r = await redeemActivationCodeAction({ linkId, code, password, email: email || undefined });
      if (r.ok) setDone(r.email); else setError(r.error);
    });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-bold">Aktivasi Akun</h1>
      {done ? (
        <div className="mt-4 space-y-4 text-sm">
          <p>Password sudah tersimpan. Silakan masuk dengan email <strong>{done}</strong>.</p>
          {/* reload penuh supaya sesi lama tidak terbawa */}
          <a href={`/${slug}/login`} className="btn btn-primary btn-md btn-full">Masuk</a>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">Masukkan kode dari pengurus, lalu buat password Anda sendiri.</p>
          <label className="block text-sm">Kode aktivasi
            <input className={`${input} mt-1 font-mono uppercase tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="one-time-code" />
          </label>
          <label className="block text-sm">Email <span className="text-muted-foreground">(isi bila email Anda belum terdaftar)</span>
            <input type="email" className={`${input} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label className="block text-sm">Password baru
            <input type="password" className={`${input} mt-1`} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
          </label>
          <label className="block text-sm">Ulangi password
            <input type="password" className={`${input} mt-1`} value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button type="submit" disabled={pending || !linkId} className="btn btn-primary btn-md btn-full">
            {pending ? "Menyimpan…" : "Simpan password"}
          </button>
        </form>
      )}
    </div>
  );
}
