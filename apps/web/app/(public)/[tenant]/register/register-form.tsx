"use client";

import { useState, useTransition, useRef } from "react";
import { authClient }   from "@/lib/auth-client";
import { useRouter }    from "next/navigation";
import { Button }         from "@/components/ui/button";
import { Input }          from "@/components/ui/input";
import { Label }          from "@/components/ui/label";
import { PasswordInput }  from "@/components/ui/password-input";
import { LegalModal }     from "@/components/akun/legal-modal";
import { AccountExistsNotice, AdminHelpButton } from "@/components/akun/account-exists-notice";
import { SignLoginForm } from "../sign/[token]/sign-login-form";
import { accountExistsMessage } from "@/lib/account-exists";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { GoogleRegisterStep } from "./google-register-step";
import { Users, User, Loader2, CheckCircle2, Info, MessageCircle } from "lucide-react";
import { PhoneInput } from "@/components/ui/phone-input";
import type { OrgLabels } from "@/lib/tenant-org-label";

type MemberLookup =
  | { found: true;  name: string; nameMasked?: boolean; hasAccount: boolean; memberId?: string; type?: "member" | "profile" }
  | { found: false };

type AccountPath = "member" | "public" | null;
type Step = "path" | "form" | "verify_otp";
const MEMBER_PATH_LABEL = "Anggota IKPM Gontor";

// ── OTP Step ──────────────────────────────────────────────────────────────────
export function OtpStep({
  phone, displayPhone, slug, claimMemberId, onVerified, onBack,
}: {
  phone: string; displayPhone: string; slug: string; claimMemberId?: string;
  onVerified: (claimToken?: string) => void; onBack: () => void;
}) {
  const [code,       setCode]       = useState("");
  const [error,      setError]      = useState<string | null>(null);
  const [isPending,  start]         = useTransition();
  const [resending,  setResending]  = useState(false);
  const [countdown,  setCountdown]  = useState(0);

  function startCountdown() {
    setCountdown(60);
    const iv = setInterval(() => {
      setCountdown(c => { if (c <= 1) { clearInterval(iv); return 0; } return c - 1; });
    }, 1000);
  }

  async function handleResend() {
    setResending(true);
    setError(null);
    try {
      const res  = await fetch("/api/akun/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, type: "register", slug, claimMemberId }),
      });
      const data = await res.json() as { error?: string };
      if (!res.ok) { setError(data.error ?? "Gagal mengirim ulang OTP."); return; }
      startCountdown();
    } catch {
      setError("Terjadi kesalahan. Coba lagi.");
    } finally {
      setResending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.trim().length !== 6) { setError("Masukkan 6 digit kode OTP."); return; }

    start(async () => {
      try {
        const res  = await fetch("/api/akun/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, code: code.trim(), type: "register", slug, claimMemberId }),
        });
        const data = await res.json() as { valid?: boolean; error?: string; claimToken?: string };
        if (!res.ok || !data.valid) {
          setError(data.error ?? "Kode tidak valid.");
          return;
        }
        onVerified(data.claimToken);
      } catch {
        setError("Terjadi kesalahan. Coba lagi.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <button
          onClick={onBack}
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
        >
          ← Kembali
        </button>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0">
            <MessageCircle className="h-4 w-4 text-green-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Verifikasi WhatsApp</h1>
            <p className="text-xs text-muted-foreground">Kode dikirim ke {displayPhone}</p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
        Kode OTP 6 digit telah dikirim ke WhatsApp Anda{claimMemberId ? ", atau ke email bila WhatsApp tidak tersedia" : ""}. Berlaku 5 menit.
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="otp">Kode OTP</Label>
          <Input
            id="otp"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="123456"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            className="text-center text-2xl tracking-[0.5em] font-mono"
            autoFocus
          />
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" className="w-full" disabled={isPending || code.length !== 6}>
          {isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Memverifikasi...</> : "Verifikasi"}
        </Button>
      </form>

      <div className="text-center text-sm text-muted-foreground">
        Tidak menerima kode?{" "}
        {countdown > 0 ? (
          <span className="text-muted-foreground">Kirim ulang dalam {countdown}d</span>
        ) : (
          <button
            onClick={handleResend}
            disabled={resending}
            className="text-primary hover:underline font-medium disabled:opacity-50"
          >
            {resending ? "Mengirim..." : "Kirim ulang"}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Register Page ─────────────────────────────────────────────────────────────
export function RegisterForm({ slug, orgName, orgLabels, adminWa }: { slug: string; orgName?: string; orgLabels: OrgLabels; adminWa: string | null }) {
  const router = useRouter();

  const [step,        setStep]        = useState<Step>("path");
  const [accountPath, setAccountPath] = useState<AccountPath>(null);

  // Form fields
  const [name,      setName]      = useState("");
  const [email,     setEmail]     = useState("");
  const [phone,     setPhone]     = useState("");
  const [stambuk,   setStambuk]   = useState("");
  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [agreed,    setAgreed]    = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [exists,    setExists]    = useState(""); // pesan "sudah terdaftar" → tampil bersama tombol Login
  const [help,      setHelp]      = useState(false); // galat yang butuh bantuan admin → tombol WhatsApp
  const [lookupBy,  setLookupBy]  = useState("Nomor Anda");
  const [isPending, start]        = useTransition();

  // Member lookup state
  const [lookup,       setLookup]       = useState<MemberLookup | null>(null);
  const [lookupStatus, setLookupStatus] = useState<"idle" | "searching" | "done">("idle");
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Legal modal
  const [modalTpl, setModalTpl] = useState<"terms" | "privacy" | null>(null);

  // Token Google yang emailnya belum punya akun → langkah lengkapi data
  const [googleToken, setGoogleToken] = useState("");

  // Klaim akun member: bukti OTP (dari verify-otp) yang harus ikut dikirim ke /api/akun/register
  const [claimToken,      setClaimToken]      = useState<string | undefined>(undefined);
  const [otpDisplayPhone, setOtpDisplayPhone]  = useState("");

  const isClaiming  = lookup?.found === true && !lookup.hasAccount;
  const claimedName = lookup?.found ? lookup.name : null;

  // ── Lookup anggota (debounced) ────────────────────────────────────────────
  function triggerLookup(params: Record<string, string>) {
    if (lookupTimer.current) clearTimeout(lookupTimer.current);
    setLookupStatus("searching");
    lookupTimer.current = setTimeout(async () => {
      try {
        const qs  = new URLSearchParams(params).toString();
        const res = await fetch(`/api/akun/lookup-member?${qs}`);
        // Rate-limited (429) atau error server lain — jangan perlakukan sebagai "tidak
        // ditemukan" (body error punya found=undefined, falsy → salah kesimpulan).
        if (!res.ok) return; // finally di bawah tetap set lookupStatus="done"
        const data = await res.json() as MemberLookup;
        setLookup(data);
        if (data.found && !data.nameMasked && !name.trim()) setName(data.name);
      } catch {
        setLookup(null);
      } finally {
        setLookupStatus("done");
      }
    }, 400);
  }

  function handleStambukBlur(val: string) {
    const v = val.trim();
    if (!v) return;
    setLookupBy("Nomor induk Anda");
    triggerLookup({ stambuk: v });
  }

  function handleEmailBlur(val: string) {
    if (accountPath !== "member" || lookup?.found) return;
    const v = val.trim();
    if (!v) return;
    setLookupBy("Email Anda");
    triggerLookup({ email: v });
  }

  function handlePhoneChange(val: string) {
    setPhone(val);
    if (accountPath !== "member" || lookup?.found) return;
    if (!val) return;
    setLookupBy("Nomor Anda");
    triggerLookup({ phone: val });
  }

  // ── Submit form → kirim OTP kalau WA tersedia, kalau tidak daftar langsung ──
  // WA Gateway bisa down/dibatasi WhatsApp (lihat docs/arsitektur-whatsapp.md § 14.1) —
  // registrasi TIDAK BOLEH ikut buntu karenanya. Cek /api/wa/available (endpoint yang
  // memang dibuat untuk ini, sebelumnya tidak pernah dipanggil) setiap submit — bukan
  // toggle manual yang bisa lupa dinyalakan admin saat kejadian.
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setExists("");
    setHelp(false);

    if (password !== confirm) { setError("Konfirmasi password tidak cocok."); return; }
    if (!agreed)              { setError("Anda harus menyetujui syarat dan ketentuan."); return; }

    start(async () => {
      try {
        // Klaim akun anggota (identitas SUDAH ada di public.members): verifikasi OTP
        // WAJIB tanpa pengecualian, dan HARUS ke nomor WA yang tercatat di data
        // keanggotaan itu sendiri — bukan tergantung toggle admin, dan bukan ke nomor
        // yang diketik bebas di form ini (lihat lib/mask-phone.ts + send-otp/route.ts).
        // Tanpa ini, siapa pun yang tahu memberId (mis. tebak nomor stambuk) bisa
        // mengklaim identitas anggota lain hanya dengan email/password miliknya sendiri.
        if (isClaiming && lookup?.found && lookup.memberId) {
          const otpRes  = await fetch("/api/akun/send-otp", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "register", slug, claimMemberId: lookup.memberId }),
          });
          const otpData = await otpRes.json() as { ok?: boolean; error?: string; code?: string; phoneMasked?: string; help?: boolean };
          if (otpData.code === "account_exists") { setExists(otpData.error ?? ""); return; }
          if (!otpRes.ok || !otpData.ok) {
            setHelp(!!otpData.help);
            setError(otpData.error ?? "Gagal mengirim OTP verifikasi. Hubungi admin untuk klaim manual.");
            return;
          }
          setOtpDisplayPhone(otpData.phoneMasked ?? "nomor WhatsApp terdaftar Anda");
          setStep("verify_otp");
          return;
        }

        const availRes  = await fetch(`/api/wa/available?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        const availData = await availRes.json() as { registerOtp?: boolean };

        if (!availData.registerOtp) {
          // WA tidak tersedia / OTP registrasi belum diaktifkan admin → daftar langsung
          // tanpa verifikasi nomor, persis alur sebelum fitur OTP ada. Hanya berlaku untuk
          // pendaftaran BARU (bukan klaim) — identitas baru tidak punya siapa pun untuk dibajak.
          await doRegister();
          return;
        }

        const otpRes  = await fetch("/api/akun/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, email, type: "register", slug }),
        });
        const otpData = await otpRes.json() as { ok?: boolean; error?: string; code?: string };
        if (otpData.code === "account_exists") { setExists(otpData.error ?? ""); return; }
        if (!otpRes.ok || !otpData.ok) {
          setError(otpData.error ?? "Gagal mengirim OTP ke WhatsApp. Pastikan nomor WA valid.");
          return;
        }
        setOtpDisplayPhone(phone);
        setStep("verify_otp");
      } catch {
        setError("Terjadi kesalahan. Coba lagi.");
      }
    });
  }

  // ── Setelah OTP terverifikasi ─────────────────────────────────────────────
  function handleOtpVerified(verifiedClaimToken?: string) {
    start(async () => {
      try {
        setClaimToken(verifiedClaimToken);
        await doRegister(verifiedClaimToken);
      } catch {
        setError("Terjadi kesalahan saat mendaftar.");
        setStep("form");
      }
    });
  }

  async function doRegister(claimTokenOverride?: string) {
    const body: Record<string, unknown> = {
      path: accountPath,
      name: isClaiming ? claimedName : name.trim(),
      email, phone, password,
      tenantSlug: slug,
    };

    if (accountPath === "member") {
      if (isClaiming && lookup?.found) {
        body.claimMemberId = lookup.memberId;
        body.claimToken    = claimTokenOverride ?? claimToken;
      } else if (stambuk.trim()) {
        body.stambukNumber = stambuk.trim();
      }
    }

    const res  = await fetch("/api/akun/register", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(body),
    });
    const data = await res.json() as { error?: string; code?: string; help?: boolean };
    if (!res.ok || data.error) {
      setHelp(!!data.help);
      if (data.code === "account_exists") setExists(data.error ?? "");
      else setError(data.error ?? "Pendaftaran gagal.");
      setStep("form");
      return;
    }

    // Auto login
    const loginRes = await authClient.signIn.email({
      email,
      password,
      callbackURL: accountPath === "member" ? `/${slug}/akun/lengkapi` : `/${slug}/akun`,
    });
    if (loginRes.error) router.push(`/${slug}/login`);
    else                router.push(accountPath === "member" ? `/${slug}/akun/lengkapi` : `/${slug}/akun`);
  }

  // ── Step: Pilih jalur ─────────────────────────────────────────────────────
  if (step === "path" || accountPath === null) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold">Daftar Akun</h1>
            <p className="text-sm text-muted-foreground">Pilih jenis keanggotaan Anda.</p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button
              onClick={() => { setAccountPath("member"); setStep("form"); }}
              className="flex items-start gap-4 rounded-xl border border-border p-4 text-left hover:border-primary/60 hover:bg-primary/5 transition-all group"
            >
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-sm">{MEMBER_PATH_LABEL}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {orgLabels.memberDescription}
                </p>
              </div>
            </button>

            <button
              onClick={() => { setAccountPath("public"); setStep("form"); }}
              className="flex items-start gap-4 rounded-xl border border-border p-4 text-left hover:border-primary/60 hover:bg-primary/5 transition-all group"
            >
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0 group-hover:bg-muted/60 transition-colors">
                <User className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <p className="font-semibold text-sm">{orgLabels.nonMemberLabel}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {orgLabels.nonMemberDescription}
                </p>
              </div>
            </button>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            Sudah punya akun?{" "}
            <a href={`/${slug}/login`} className="text-primary hover:underline font-medium">Masuk di sini</a>
          </p>
        </div>
      </div>
    );
  }

  if (googleToken) {
    return <GoogleRegisterStep adminWa={adminWa} idToken={googleToken} path={accountPath} slug={slug} onBack={() => setGoogleToken("")} />;
  }

  // ── Step: OTP verifikasi ──────────────────────────────────────────────────
  if (step === "verify_otp") {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          {error && (
            <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              {error}
            </div>
          )}
          <OtpStep
            phone={phone}
            displayPhone={otpDisplayPhone || phone}
            slug={slug}
            claimMemberId={isClaiming && lookup?.found ? lookup.memberId : undefined}
            onVerified={handleOtpVerified}
            onBack={() => { setStep("form"); setError(null); }}
          />
          {isPending && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Membuat akun...
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Step: Form registrasi ─────────────────────────────────────────────────
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">

        <div className="space-y-3">
          <button
            onClick={() => { setStep("path"); setAccountPath(null); setLookup(null); setLookupStatus("idle"); setStambuk(""); setName(""); }}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
          >
            ← Kembali
          </button>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              accountPath === "member" ? "bg-primary/10" : "bg-muted"
            }`}>
              {accountPath === "member"
                ? <Users className="h-4 w-4 text-primary" />
                : <User  className="h-4 w-4 text-muted-foreground" />}
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Daftar Akun</h1>
              <p className="text-xs text-muted-foreground">
                {accountPath === "member" ? MEMBER_PATH_LABEL : orgLabels.nonMemberLabel}
              </p>
            </div>
          </div>
        </div>

        {accountPath === "member" && lookup?.found && !lookup.hasAccount && (
          <div className="flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm">
            <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
            <p className="text-green-800">
              Data ditemukan atas nama <span className="font-semibold">{lookup.name}</span>.
              Lanjutkan untuk mengklaim akun Anda.
            </p>
          </div>
        )}

        {accountPath === "member" && lookup?.found && lookup.hasAccount && !exists && (
          <AccountExistsNotice slug={slug} message={accountExistsMessage(lookup.type !== "profile", lookupBy)}
            adminWa={adminWa} name={name} email={email} />
        )}

        {accountPath === "member" && lookupStatus === "done" && lookupBy === "Nomor induk Anda" && lookup && !lookup.found && (
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2.5 text-sm">
            <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
            <p className="text-blue-800">
              Anda dapat menggunakan Nomor induk ini untuk pendaftaran.
            </p>
          </div>
        )}

        <GoogleLoginButton
          dest={`/${slug}/akun`} text="signup_with" onNoAccount={setGoogleToken}
          forgotHref={`/${slug}/forgot-password`} accountName={orgName}
        />

        <form onSubmit={handleSubmit} className="space-y-4">

          {accountPath === "member" && (
            <div className="space-y-1.5">
              <Label htmlFor="stambuk">
                Nomor Induk Gontor <span className="text-muted-foreground font-normal">(opsional)</span>
              </Label>
              <Input
                id="stambuk"
                value={stambuk}
                onChange={(e) => { setStambuk(e.target.value); setLookup(null); setLookupStatus("idle"); }}
                onBlur={(e) => handleStambukBlur(e.target.value)}
                placeholder="Contoh: 1234 atau 1234-A"
                autoComplete="off"
              />
              <p className="text-xs text-muted-foreground">
                Masukkan untuk verifikasi data keanggotaan Anda.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="name">Nama Lengkap</Label>
            <Input
              id="name"
              value={isClaiming ? (claimedName ?? "") : name}
              onChange={(e) => !isClaiming && setName(e.target.value)}
              readOnly={isClaiming}
              placeholder="Nama sesuai identitas"
              required
              autoComplete="name"
              className={isClaiming ? "bg-muted text-muted-foreground" : ""}
            />
            {isClaiming && (
              <p className="text-xs text-muted-foreground">Nama diambil dari data keanggotaan.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={(e) => handleEmailBlur(e.target.value)}
              placeholder="nama@email.com"
              required
              autoComplete="email"
            />
          </div>

          <div className="space-y-1.5">
            <PhoneInput
              label="Nomor WhatsApp"
              value={phone}
              onChange={handlePhoneChange}
              required
            />
            <p className="text-xs text-muted-foreground">
              {isClaiming
                ? "Klaim akun anggota: kode OTP verifikasi akan dikirim ke nomor WhatsApp yang TERDAFTAR di data keanggotaan Anda, bukan nomor di atas."
                : "Kode OTP verifikasi akan dikirim ke nomor WhatsApp ini."}
            </p>
          </div>

          <PasswordInput
            id="password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 karakter"
            required
            minLength={8}
            autoComplete="new-password"
          />

          <PasswordInput
            id="confirm"
            label="Konfirmasi Password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Ulangi password"
            required
            autoComplete="new-password"
          />

          <div className="flex items-start gap-2.5 pt-1">
            <input
              id="agreed"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-primary cursor-pointer"
            />
            <label htmlFor="agreed" className="text-sm text-muted-foreground leading-snug cursor-pointer select-none">
              Saya menyetujui{" "}
              <button type="button" onClick={() => setModalTpl("terms")} className="text-primary hover:underline font-medium">
                Syarat dan Ketentuan
              </button>{" "}serta{" "}
              <button type="button" onClick={() => setModalTpl("privacy")} className="text-primary hover:underline font-medium">
                Kebijakan Privasi
              </button>.
            </label>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {help && <AdminHelpButton adminWa={adminWa} name={isClaiming ? claimedName ?? "" : name} email={email} />}

          <Button
            type="submit"
            className="w-full"
            // Email/nomor yang sudah berakun tetap boleh dikirim: server menjawab sinkron atau tidak.
            // Nomor induk tidak — server tidak memeriksanya, bisa jadi anggota ganda.
            disabled={isPending || !agreed || (lookup?.found && lookup.hasAccount && lookupBy === "Nomor induk Anda")}
          >
            {isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Memproses...</> : "Daftar"}
          </Button>
        </form>

        {/* Di luar <form>: isian login punya form sendiri */}
        {exists && (
          <AccountExistsNotice slug={slug} message={exists} adminWa={adminWa}
            name={isClaiming ? claimedName ?? "" : name} email={email}>
            <SignLoginForm slug={slug} redirectTo={`/${slug}/gabung`} defaultEmail={email} />
          </AccountExistsNotice>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Sudah punya akun?{" "}
          <a href={`/${slug}/login`} className="text-primary hover:underline font-medium">Masuk di sini</a>
        </p>
      </div>

      {modalTpl && (
        <LegalModal slug={slug} template={modalTpl} open={!!modalTpl} onClose={() => setModalTpl(null)} />
      )}
    </div>
  );
}
