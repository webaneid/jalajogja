"use client";

import { useState, useTransition } from "react";
import { acceptInviteAction } from "./actions";

type Props = {
  slug:          string;
  token:         string;
  hasAccount:    boolean;          // anggota yang diundang sudah punya akun (sudah klaim)
  isOwnAccount:  boolean;          // yang login sekarang = akun anggota itu
  loggedInName:  string | null;
  loggedInEmail: string | null;
};

const primary = "block w-full rounded-md bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50";
const secondary = "block w-full rounded-md border border-border px-4 py-2.5 text-center text-sm font-medium hover:bg-muted/40";

export function InviteAcceptClient({ slug, token, hasAccount, isOwnAccount, loggedInName, loggedInEmail }: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://jalakarta.com";
  const loginUrl = `/${slug}/login?redirect=${encodeURIComponent(`/${slug}/invite?token=${token}`)}`;

  function handleAccept() {
    setError("");
    startTransition(async () => {
      const res = await acceptInviteAction(slug, token);
      if (res.success) {
        setSuccess(true);
        setTimeout(() => { window.location.href = `${appUrl}/app/${res.slug}/dashboard`; }, 1500);
      } else {
        setError(res.error);
      }
    });
  }

  if (success) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-center space-y-1">
        <p className="font-semibold text-green-800 text-sm">Berhasil bergabung!</p>
        <p className="text-xs text-green-700">Mengalihkan ke dashboard...</p>
      </div>
    );
  }

  if (isOwnAccount) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 text-sm">
          <p className="text-muted-foreground text-xs mb-0.5">Login sebagai</p>
          <p className="font-medium">{loggedInName}</p>
          <p className="text-xs text-muted-foreground">{loggedInEmail}</p>
        </div>
        {error && <p className="text-sm text-destructive rounded-md bg-destructive/10 px-3 py-2">{error}</p>}
        <button onClick={handleAccept} disabled={isPending} className={primary}>
          {isPending ? "Memproses..." : "Terima Undangan & Masuk Dashboard"}
        </button>
      </div>
    );
  }

  // Login dengan akun lain: keluar dulu — halaman login akan langsung mengalihkan bila masih ada sesi
  if (loggedInEmail) {
    return (
      <p className="rounded-lg border border-border p-4 text-sm">
        Anda sedang login sebagai {loggedInEmail}, bukan akun anggota yang diundang. Keluar dulu atau buka link ini
        di jendela privat.
      </p>
    );
  }

  if (hasAccount) {
    return <a href={loginUrl} className={primary}>Login untuk menerima undangan</a>;
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-5 text-sm">
      <p className="font-semibold">Verifikasi akun anggota dulu</p>
      <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
        <li>Klaim akun Anda (pilih anggota IKPM, lalu masukkan kode verifikasi).</li>
        <li>Buka link undangan ini lagi, lalu terima.</li>
      </ol>
      <a href={`/${slug}/register`} className={primary}>Klaim &amp; verifikasi akun</a>
      <a href={loginUrl} className={secondary}>Sudah klaim? Login</a>
      <p className="text-xs text-muted-foreground">Tidak bisa menerima kode? Minta pengurus mengirim kode aktivasi.</p>
    </div>
  );
}
