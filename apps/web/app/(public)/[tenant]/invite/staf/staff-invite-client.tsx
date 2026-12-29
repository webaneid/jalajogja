"use client";

import { useState, useTransition } from "react";
import { PublicButton } from "@/components/website/public/ui/public-button";
import { acceptStaffInviteAction } from "./actions";

export function StaffInviteClient({ slug, token, email, hasAccount, isOwnAccount, blocked, appUrl }: {
  slug: string; token: string; email: string; hasAccount: boolean; isOwnAccount: boolean; blocked: string | null; appUrl: string;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function accept(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await acceptStaffInviteAction(slug, token, hasAccount ? undefined : password);
      if (res.success) setDone(true);
      else setError(res.error);
    });
  }

  if (done) {
    return (
      <div className="space-y-3 text-sm">
        <p>Akses dashboard sudah aktif.</p>
        <PublicButton href={`${appUrl}/app/${hasAccount ? `${slug}/dashboard` : "login"}`}>
          {hasAccount ? "Buka Dashboard" : "Login Dashboard"}
        </PublicButton>
      </div>
    );
  }
  if (blocked) return <p className="text-sm text-destructive">{blocked}</p>;
  if (hasAccount && !isOwnAccount) {
    return (
      <div className="space-y-3 text-sm">
        <p>Anda sudah punya akun ({email}, atau akun anggota Anda). Login dengan akun itu, lalu buka tautan undangan ini lagi. Lupa password bisa diatur ulang lewat email.</p>
        <PublicButton href={`${appUrl}/app/login`}>Login</PublicButton>
      </div>
    );
  }
  return (
    <form onSubmit={accept} className="space-y-3">
      {!hasAccount && (
        <div>
          <label className="mb-1 block text-sm">Buat password (minimal 8 karakter)</label>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary btn-md btn-full">Terima Undangan</button>
    </form>
  );
}
