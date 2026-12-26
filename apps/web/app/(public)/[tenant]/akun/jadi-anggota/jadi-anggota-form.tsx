"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LegalModal } from "@/components/akun/legal-modal";
import { OtpStep } from "../../register/register-form";
import type { UpgradeCandidate } from "@/lib/upgrade-member.server";

type Props = {
  slug: string; baseUrl: string; tenantName: string;
  name: string; email: string; phone: string; candidate: UpgradeCandidate;
};
type Claim = { memberId: string; maskedName: string; byGoogle: boolean };

export function JadiAnggotaForm({ slug, baseUrl, tenantName, name: akunName, email, phone, candidate }: Props) {
  const [name, setName]       = useState(akunName);
  const [stambuk, setStambuk] = useState("");
  const [agreed, setAgreed]   = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [notice, setNotice]   = useState<string | null>(null);
  const [claim, setClaim]     = useState<Claim | null>(candidate.kind === "claim" ? candidate : null);
  const [otpTo, setOtpTo]     = useState<string | null>(null);
  const [modal, setModal]     = useState<"terms" | "privacy" | null>(null);
  const [pending, start]      = useTransition();

  const blocked = candidate.kind === "has_account"
    ? "Data anggota dengan nomor atau email ini sudah punya akun. Keluar, lalu masuk dengan akun anggota tersebut."
    : candidate.kind === "ambiguous"
      ? "Nomor atau email Anda tercatat di lebih dari satu data anggota. Hubungi admin untuk menyambungkannya."
      : null;

  async function lookupStambuk() {
    const v = stambuk.trim();
    setNotice(null);
    if (!v || candidate.kind === "claim") return;
    setClaim(null);
    try {
      const res = await fetch(`/api/akun/lookup-member?stambuk=${encodeURIComponent(v)}`);
      if (!res.ok) return;
      const d = await res.json() as { found: boolean; name?: string; memberId?: string; hasAccount?: boolean };
      if (!d.found || !d.memberId) return;
      if (d.hasAccount) setNotice("Nomor induk ini sudah punya akun anggota. Jika itu Anda, keluar lalu masuk dengan akun tersebut.");
      else setClaim({ memberId: d.memberId, maskedName: d.name ?? "", byGoogle: false });
    } catch { /* pencarian hanya bantuan; server tetap memeriksa saat daftar */ }
  }

  async function upgrade(claimToken?: string) {
    const res = await fetch("/api/akun/upgrade-member", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug, agreed, name, stambuk, claimMemberId: claim?.memberId, claimToken }),
    });
    const d = await res.json().catch(() => ({})) as { error?: string };
    if (!res.ok) { setOtpTo(null); setError(d.error ?? "Pendaftaran gagal."); return; }
    window.location.href = `${baseUrl}/akun/lengkapi`; // muat ulang penuh: identitas akun berubah
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!agreed) { setError("Anda harus menyetujui syarat dan ketentuan."); return; }
    start(async () => {
      try {
        if (!claim || claim.byGoogle) { await upgrade(); return; }
        const res = await fetch("/api/akun/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "register", slug, claimMemberId: claim.memberId }),
        });
        const d = await res.json() as { ok?: boolean; error?: string; phoneMasked?: string };
        if (!res.ok || !d.ok) { setError(d.error ?? "Gagal mengirim kode. Hubungi admin untuk klaim manual."); return; }
        setOtpTo(d.phoneMasked ?? "kontak yang terdaftar");
      } catch {
        setError("Terjadi kesalahan. Coba lagi.");
      }
    });
  }

  if (otpTo && claim) {
    return (
      <div className="max-w-sm mx-auto">
        <OtpStep
          phone={phone} displayPhone={otpTo} slug={slug} claimMemberId={claim.memberId}
          onVerified={(token) => start(async () => { await upgrade(token); })}
          onBack={() => { setOtpTo(null); setError(null); }}
        />
        {pending && <p className="mt-3 text-center text-sm text-muted-foreground">Memproses...</p>}
      </div>
    );
  }

  return (
    <div className="max-w-md space-y-4">
      <div>
        <h1 className="text-lg font-bold">Daftar menjadi Anggota</h1>
        <p className="text-sm text-muted-foreground">
          {tenantName}. Akun dan riwayat transaksi Anda tetap sama.
        </p>
      </div>

      {blocked ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">{blocked}</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {candidate.kind === "none" && (
            <div className="space-y-1.5">
              <Label htmlFor="stambuk">
                Nomor Induk Gontor <span className="text-muted-foreground font-normal">(opsional)</span>
              </Label>
              <Input id="stambuk" value={stambuk} autoComplete="off" placeholder="Contoh: 1234 atau 1234-A"
                onChange={(e) => { setStambuk(e.target.value); setClaim(null); setNotice(null); }}
                onBlur={() => void lookupStambuk()} />
            </div>
          )}

          {claim ? (
            <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
              Data anggota ditemukan atas nama <strong>{claim.maskedName}</strong>.{" "}
              {claim.byGoogle ? "Email Google Anda cocok, data bisa langsung disambungkan."
                : "Kode verifikasi dikirim ke kontak yang tercatat di data tersebut."}
            </p>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="name">Nama Lengkap</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}

          {notice && <p className="text-sm text-amber-700">{notice}</p>}

          <dl className="rounded-lg border border-border px-3 py-2.5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Email</dt><dd className="truncate">{email}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Nomor HP</dt><dd>{phone}</dd></div>
          </dl>

          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary" />
            <span>
              Saya menyetujui{" "}
              <button type="button" onClick={() => setModal("terms")} className="text-primary hover:underline font-medium">Syarat dan Ketentuan</button>
              {" "}serta{" "}
              <button type="button" onClick={() => setModal("privacy")} className="text-primary hover:underline font-medium">Kebijakan Privasi</button>.
            </span>
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <button type="submit" disabled={pending || !agreed} className="btn btn-primary btn-md btn-full disabled:opacity-50">
            {pending ? "Memproses..." : "Daftar menjadi Anggota"}
          </button>
        </form>
      )}

      {modal && <LegalModal slug={slug} template={modal} open onClose={() => setModal(null)} />}
    </div>
  );
}
