"use client";

import { NewPasswordForm } from "@/components/auth/new-password-form";

export function ResetPasswordForm({ slug }: { slug: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Buat Password Baru</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Masukkan password baru untuk akun Anda.
          </p>
        </div>
        <NewPasswordForm loginHref={`/${slug}/login`} forgotHref={`/${slug}/forgot-password`} />
        <p className="text-center text-sm text-muted-foreground">
          <a href={`/${slug}/login`} className="text-primary hover:underline">
            Kembali ke halaman masuk
          </a>
        </p>
      </div>
    </div>
  );
}
