"use client";

// Langkah terakhir "Daftar dengan Google" — docs/arsitektur-login-google.md § 2.1.
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { LegalModal } from "@/components/akun/legal-modal";
import { AccountExistsNotice } from "@/components/akun/account-exists-notice";
import { accountExistsMessage } from "@/lib/account-exists";

type Check = { status: string; name?: string; email?: string; claim?: { name: string; graduationYear: number | null; hasPhone: boolean } | null };

const MESSAGES: Record<string, string> = {
  claim_gone:         "Data anggota ini tidak bisa diklaim lagi. Muat ulang halaman dan coba lagi.",
  phone:              "Nomor WhatsApp tidak sah.",
  phone_taken:        "Nomor ini sudah tercatat. Daftar lewat formulir biasa (dengan kode verifikasi) atau hubungi pengurus.",
  member_protected:   "Data anggota ini harus diaktifkan lewat pengurus. Minta kode aktivasi.",
  too_many:           "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
};
const ADA: Record<string, string> = {
  has_account:        accountExistsMessage(false, "Email Anda"),
  email_taken:        accountExistsMessage(false, "Email Anda"),
  member_has_account: accountExistsMessage(true, "Email Anda"),
};
const message = (status?: string) => ADA[status ?? ""] ?? MESSAGES[status ?? ""] ?? "Pendaftaran gagal. Coba lagi.";

export function GoogleRegisterStep({ idToken, path, slug, onBack, adminWa }: {
  idToken: string; path: "member" | "public"; slug: string; onBack: () => void; adminWa: string | null;
}) {
  const [check, setCheck] = useState<Check | null>(null);
  const [claim, setClaim] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [stambuk, setStambuk] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"terms" | "privacy" | null>(null);

  async function post(extra: object) {
    const res = await fetch("/api/akun/google-register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken, path, slug, ...extra }),
    });
    const data = await res.json() as Check & { user?: unknown; error?: string };
    return { res, data, status: res.status === 429 ? "too_many" : data.status };
  }

  useEffect(() => {
    post({})
      .then(({ res, data, status }) => {
        if (!res.ok || data.status !== "new") { setError(message(status)); return; }
        setCheck(data);
        setName(data.name ?? "");
        if (!data.claim) setClaim(false);
      })
      .catch(() => setError(message()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idToken]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data, status } = await post({ submit: true, claim, name, whatsapp, stambuk, agreed });
      if (data.user) { window.location.href = path === "member" ? `/${slug}/akun/lengkapi` : `/${slug}/akun`; return; }
      setError(message(status));
    } catch {
      setError(message());
    }
    setBusy(false);
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-5">
        <button type="button" onClick={onBack} className="text-xs text-muted-foreground hover:text-foreground">
          ← Kembali
        </button>
        <div>
          <h1 className="text-lg font-bold">Daftar dengan Google</h1>
          {check && <p className="text-xs text-muted-foreground">{check.email}</p>}
        </div>

        {!check && !error && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}

        {check?.claim && claim === null && (
          <div className="space-y-3 rounded-lg border border-border p-4 text-sm">
            <p>
              Kami menemukan data anggota dengan email ini:{" "}
              <span className="font-semibold">{check.claim.name}</span>
              {check.claim.graduationYear ? `, angkatan ${check.claim.graduationYear}` : ""}. Apakah ini Anda?
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setClaim(true)}>Ya, ini saya</button>
              <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setClaim(false)}>Bukan saya</button>
            </div>
          </div>
        )}

        {check && claim !== null && (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="gname">Nama Lengkap</Label>
              <Input id="gname" required readOnly={claim} value={claim ? check.claim?.name ?? "" : name}
                onChange={(e) => setName(e.target.value)} className={claim ? "bg-muted text-muted-foreground" : ""} />
            </div>
            {claim && check.claim?.hasPhone ? (
              <p className="text-xs text-muted-foreground">Nomor yang tercatat tetap dipakai. Bisa diubah di halaman Lengkapi Data.</p>
            ) : (
              <PhoneInput label="Nomor WhatsApp" value={whatsapp} onChange={setWhatsapp} required />
            )}
            {path === "member" && !claim && (
              <div className="space-y-1.5">
                <Label htmlFor="gstambuk">
                  Nomor Induk Gontor <span className="font-normal text-muted-foreground">(opsional)</span>
                </Label>
                <Input id="gstambuk" value={stambuk} onChange={(e) => setStambuk(e.target.value)} autoComplete="off" />
              </div>
            )}
            <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
              <span>
                Saya menyetujui{" "}
                <button type="button" onClick={() => setModal("terms")} className="font-medium text-primary underline">Syarat dan Ketentuan</button>
                {" "}serta{" "}
                <button type="button" onClick={() => setModal("privacy")} className="font-medium text-primary underline">Kebijakan Privasi</button>.
              </span>
            </label>
            <Button type="submit" className="w-full" disabled={busy || !agreed || (!whatsapp && !(claim && check.claim?.hasPhone))}>
              {busy ? "Memproses..." : "Daftar"}
            </Button>
          </form>
        )}

        {error && Object.values(ADA).includes(error) && <AccountExistsNotice slug={slug} message={error} adminWa={adminWa} name={name} email={check?.email} />}
        {error && !Object.values(ADA).includes(error) && (
          <p className="text-sm text-destructive">
            {error}{" "}
            <a href={`/${slug}/login`} className="underline">Ke halaman masuk</a>
          </p>
        )}
      </div>

      {modal && <LegalModal slug={slug} template={modal} open onClose={() => setModal(null)} />}
    </div>
  );
}
