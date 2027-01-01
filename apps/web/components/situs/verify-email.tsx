"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Tanpa token: kirim tautan. Dengan token: pakai tautannya (butuh klik, bukan otomatis). */
export function VerifyEmail({ token }: { token?: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/daftar/verifikasi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(token ? { token } : {}),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.ok && token) { router.push("/mulai"); router.refresh(); return; }
    setMessage(res.ok ? "Tautan sudah dikirim. Cek email Anda (juga folder spam)." : data.error ?? "Gagal. Coba lagi.");
    setBusy(res.ok);
  }

  return (
    <div className="space-y-2">
      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={run}>
        {token ? "Verifikasi email saya" : "Kirim tautan verifikasi"}
      </button>
      {message && <p className="text-sm">{message}</p>}
    </div>
  );
}
