"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Turnstile } from "@/components/ui/turnstile";
import { CompleteForm, signupMessage, type SignupCheck } from "./complete-form";

const Divider = () => (
  <div className="flex items-center gap-3 text-xs text-muted-foreground">
    <span className="h-px flex-1 bg-border" />atau<span className="h-px flex-1 bg-border" />
  </div>
);

/** Tombol Google; akun baru → langkah akhir pendaftaran. */
function useGoogleSignup() {
  const [google, setGoogle] = useState<{ idToken: string; check: SignupCheck } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onNoAccount(idToken: string) {
    setError(null);
    const res = await fetch("/api/daftar/selesai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const check = (await res.json()) as SignupCheck;
    if (check.status === "new") setGoogle({ idToken, check });
    else setError(signupMessage(check.status));
  }
  return { google, error, onNoAccount };
}

export function LoginForm() {
  const { google, error: googleError, onNoAccount } = useGoogleSignup();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (google) return <CompleteForm proof={{ idToken: google.idToken }} check={google.check} />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (res.ok) { window.location.href = "/mulai"; return; }
      setError(res.status === 429 ? "Terlalu banyak percobaan. Coba lagi sebentar." : "Email atau kata sandi salah.");
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <GoogleLoginButton dest="/mulai" forgotHref="/masuk/lupa-password" onNoAccount={onNoAccount} />
      {googleError && <p className="text-center text-sm text-destructive">{googleError}</p>}
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="l-email">Email</Label>
          <Input id="l-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between">
            <Label htmlFor="l-pass">Kata sandi</Label>
            <Link href="/masuk/lupa-password" className="text-xs underline">Lupa kata sandi?</Link>
          </div>
          <Input id="l-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button type="submit" className="btn btn-primary btn-md btn-full" disabled={busy}>{busy ? "Memeriksa..." : "Masuk"}</button>
      </form>
      <p className="text-center text-sm">Belum punya akun? <Link href="/daftar" className="font-medium underline">Daftar</Link></p>
    </div>
  );
}

export function RegisterForm({ siteKey }: { siteKey: string | null }) {
  const { google, error: googleError, onNoAccount } = useGoogleSignup();
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setError(null); }, [email]);

  if (google) return <CompleteForm proof={{ idToken: google.idToken }} check={google.check} />;
  if (sent) {
    return (
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        Kami mengirim tautan ke <strong>{email}</strong>. Buka email itu untuk melanjutkan (cek juga folder spam). Tautan berlaku 1 jam.
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/daftar/mulai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, turnstile: captcha }),
      });
      const data = (await res.json()) as { status?: string };
      if (data.status === "sent") { setSent(true); return; }
      setError(data.status === "invalid" ? "Alamat email tidak valid."
        : data.status === "captcha" ? "Pemeriksaan keamanan gagal. Coba lagi."
        : data.status === "mail_off" ? "Pengiriman email belum aktif. Hubungi pengelola."
        : res.status === 429 ? "Terlalu banyak permintaan. Coba lagi 15 menit lagi."
        : "Gagal mengirim. Coba lagi.");
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    }
    // Token Turnstile sekali pakai
    setCaptcha(""); setRound((n) => n + 1); setBusy(false);
  }

  return (
    <div className="space-y-4">
      <GoogleLoginButton dest="/mulai" forgotHref="/masuk/lupa-password" text="signup_with" onNoAccount={onNoAccount} />
      {googleError && <p className="text-center text-sm text-destructive">{googleError}</p>}
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="r-email">Email</Label>
          <Input id="r-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {siteKey && <Turnstile key={round} siteKey={siteKey} action="daftar" onToken={setCaptcha} />}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button type="submit" className="btn btn-primary btn-md btn-full" disabled={busy || (!!siteKey && !captcha)}>
          {busy ? "Mengirim..." : "Daftar dengan email"}
        </button>
      </form>
      <p className="text-center text-sm">Sudah punya akun? <Link href="/masuk" className="font-medium underline">Masuk</Link></p>
    </div>
  );
}
