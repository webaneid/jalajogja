"use client";

import { useEffect, useRef, useState } from "react";

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
const googleId = () => (window as unknown as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;
const SCRIPT = "https://accounts.google.com/gsi/client";

/** Tombol "Masuk/Daftar dengan Google". Tidak tampil bila GOOGLE_CLIENT_ID belum diisi. */
export function GoogleLoginButton({ dest, registerHref, forgotHref, accountName = "Jalakarta", text = "signin_with", onNoAccount }: {
  dest: string; registerHref?: string; forgotHref?: string; accountName?: string;
  text?: "signin_with" | "signup_with"; onNoAccount?: (idToken: string) => void;
}) {
  const [clientId, setClientId] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [step, setStep] = useState<"button" | "no_account" | "confirm">("button");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  async function send(idToken: string, extra: { password?: string } = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/akun/google-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, ...extra }),
      });
      const data = await res.json() as { status?: string; user?: unknown; error?: string };
      if (res.ok && data.user) { window.location.href = dest; return; }
      if (data.status === "no_account") {
        if (onNoAccount) { onNoAccount(idToken); return; }
        setStep("no_account");
      }
      else if (data.status === "need_confirm") setStep("confirm");
      else if (data.status === "wrong_password") setError("Password salah.");
      else if (data.status === "too_many" || res.status === 429) setError("Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");
      else setError("Masuk dengan Google gagal. Coba lagi.");
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    }
    setBusy(false);
  }

  useEffect(() => {
    fetch("/api/akun/google-login")
      .then((r) => r.json())
      .then((d: { clientId: string | null }) => setClientId(d.clientId))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!clientId || step !== "button") return;
    const render = () => {
      const gid = googleId();
      if (!gid || !holder.current) return;
      gid.initialize({ client_id: clientId, callback: (r) => { setToken(r.credential); void send(r.credential); } });
      gid.renderButton(holder.current, {
        theme: "outline", size: "large", shape: "pill", text, locale: "id",
        width: Math.min(holder.current.offsetWidth || 320, 400),
      });
    };
    if (googleId()) { render(); return; }
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = Object.assign(document.createElement("script"), { src: SCRIPT, async: true });
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    return () => script.removeEventListener("load", render);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, step]);

  if (!clientId) return null;

  return (
    <div className="space-y-2">
      {step === "button" && <div ref={holder} className="flex min-h-10 justify-center" />}

      {step === "no_account" && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          Belum ada akun dengan email Google ini.{" "}
          {registerHref && <a className="font-medium text-primary underline" href={registerHref}>Daftar dulu</a>}
        </p>
      )}

      {step === "confirm" && (
        <form className="space-y-2 rounded-lg border border-border p-3 text-sm"
          onSubmit={(e) => { e.preventDefault(); void send(token, { password }); }}>
          <p>Email ini sudah punya akun. Masukkan password akun {accountName} sekali untuk menyambungkannya ke Google.</p>
          <input type="password" autoComplete="current-password" required value={password} disabled={busy}
            onChange={(e) => setPassword(e.target.value)} placeholder="Password"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          <button type="submit" className="btn btn-primary btn-sm btn-full" disabled={busy}>Sambungkan</button>
          <p className="text-xs text-muted-foreground">
            Lupa password?{" "}
            {forgotHref
              ? <a className="underline" href={forgotHref}>Buat password baru</a>
              : "Gunakan menu Lupa password di halaman masuk organisasi Anda"}
            , lalu ulangi.
          </p>
        </form>
      )}

      {error && <p className="text-center text-sm text-destructive">{error}</p>}
    </div>
  );
}
