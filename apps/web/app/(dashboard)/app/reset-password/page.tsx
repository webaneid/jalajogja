import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth/new-password-form";

export const metadata: Metadata = { title: "Buat Password Baru", robots: "noindex,nofollow", referrer: "no-referrer" };

export default function AdminResetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40">
      <div className="w-full max-w-md px-4">
        <div className="rounded-xl border bg-card p-8 shadow-sm space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Buat Password Baru</h1>
            <p className="mt-1 text-sm text-muted-foreground">Masukkan password baru untuk akun Anda.</p>
          </div>
          <NewPasswordForm loginHref="/app/login" forgotHref="/app/lupa-password" />
          <p className="text-center text-sm">
            <a href="/app/login" className="text-primary hover:underline">Kembali ke halaman masuk</a>
          </p>
        </div>
      </div>
    </div>
  );
}
