"use client";

import { useState } from "react";
import Link from "next/link";
import { PhoneInput } from "@/components/ui/phone-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type SignupCheck = {
  status: string; email?: string; name?: string;
  claim?: { name: string; graduationYear: number | null; hasPhone: boolean } | null;
};

const MESSAGES: Record<string, string> = {
  consent: "Centang persetujuan lebih dulu.",
  name: "Nama wajib diisi.",
  phone: "Nomor WhatsApp tidak valid.",
  phone_taken: "Nomor WhatsApp itu sudah dipakai akun lain.",
  too_short: "Kata sandi minimal 8 karakter.",
  has_account: "Email ini sudah punya akun. Silakan masuk.",
  member_protected: "Data anggota ini milik pengurus. Minta kode aktivasi ke pengurus organisasi Anda.",
  claim_gone: "Data anggota itu sudah dipakai. Muat ulang halaman.",
  expired: "Tautan sudah tidak berlaku. Daftar ulang dari awal.",
  use_email: "Untuk alamat email ini, daftarlah lewat formulir email.",
};
export const signupMessage = (status: string) => MESSAGES[status] ?? "Gagal. Coba lagi.";

/** Langkah akhir pendaftaran, dipakai jalur email (token) dan jalur Google (idToken). */
export function CompleteForm({ proof, check }: { proof: { token?: string; idToken?: string }; check: SignupCheck }) {
  const [claim, setClaim] = useState(!!check.claim);
  const [name, setName] = useState(check.name ?? "");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needPhone = !(claim && check.claim?.hasPhone);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/daftar/selesai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...proof, submit: true, name, whatsapp, password, claim, agreed }),
      });
      const data = (await res.json()) as { status?: string; user?: unknown };
      if (res.ok && data.user) { window.location.href = "/mulai"; return; }
      setError(signupMessage(data.status ?? ""));
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-muted-foreground">Mendaftar sebagai <strong className="text-foreground">{check.email}</strong></p>

      {check.claim && (
        <label className="flex gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <input type="checkbox" className="mt-1" checked={claim} onChange={(e) => setClaim(e.target.checked)} />
          <span>
            Kami menemukan data anggota <strong>{check.claim.name}</strong>
            {check.claim.graduationYear ? ` (angkatan ${check.claim.graduationYear})` : ""}. Ini saya.
          </span>
        </label>
      )}

      {!claim && (
        <div className="space-y-1.5">
          <Label htmlFor="s-name">Nama lengkap</Label>
          <Input id="s-name" value={name} maxLength={150} autoComplete="name" required onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      {needPhone && (
        <div className="relative">
          <PhoneInput label="Nomor WhatsApp" required value={whatsapp} onChange={setWhatsapp} />
        </div>
      )}
      {proof.token && (
        <div className="space-y-1.5">
          <Label htmlFor="s-pass">Buat kata sandi</Label>
          <Input id="s-pass" type="password" autoComplete="new-password" minLength={8} required value={password}
            onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 8 karakter" />
        </div>
      )}
      <label className="flex gap-3 text-sm">
        <input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          Saya menyetujui <Link href="/syarat" target="_blank" className="underline">Syarat Layanan</Link> dan{" "}
          <Link href="/privasi" target="_blank" className="underline">Kebijakan Privasi</Link>.
        </span>
      </label>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button type="submit" className="btn btn-primary btn-md btn-full" disabled={busy || !agreed}>
        {busy ? "Membuat akun..." : "Buat akun"}
      </button>
    </form>
  );
}
