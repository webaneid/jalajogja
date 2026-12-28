"use client";

import { useState, useTransition, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient }    from "@/lib/auth-client";
import { Button }        from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";

type Props = { loginHref: string; forgotHref: string };

function ResetForm({ loginHref, forgotHref }: Props) {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const token        = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [error,    setError]    = useState<string | null>(null);
  const [isPending, start]      = useTransition();

  if (!token) {
    return (
      <div className="text-center space-y-3">
        <p className="text-destructive font-medium">Link tidak valid atau sudah kadaluarsa.</p>
        <a href={forgotHref} className="text-sm text-primary hover:underline">
          Minta link baru
        </a>
      </div>
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) { setError("Konfirmasi password tidak cocok."); return; }
    if (password.length < 8 || password.length > 128) { setError("Password 8–128 karakter."); return; }

    start(async () => {
      const res = await authClient.resetPassword({ newPassword: password, token });
      if (res.error) {
        setError(res.error.status === 429
          ? "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi."
          : "Link sudah kadaluarsa atau tidak valid. Minta link baru.");
      } else {
        router.push(`${loginHref}?reset=1`);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PasswordInput
        id="password"
        label="Password Baru"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Min. 8 karakter"
        required
        autoComplete="new-password"
      />

      <PasswordInput
        id="confirm"
        label="Konfirmasi Password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        placeholder="Ulangi password baru"
        required
        autoComplete="new-password"
      />

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Memproses..." : "Simpan Password Baru"}
      </Button>
    </form>
  );
}

/** Isian password baru dari tautan email (atau token OTP). */
export function NewPasswordForm(props: Props) {
  return (
    <Suspense fallback={<p className="text-sm text-center text-muted-foreground">Memuat...</p>}>
      <ResetForm {...props} />
    </Suspense>
  );
}
