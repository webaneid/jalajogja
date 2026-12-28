import type { Metadata } from "next";
import { EmailResetForm } from "@/components/auth/email-reset-form";

export const metadata: Metadata = { title: "Lupa Password", robots: "noindex,nofollow" };

export default function AdminForgotPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40">
      <div className="w-full max-w-md px-4">
        <div className="rounded-xl border bg-card p-8 shadow-sm space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-bold">Lupa Password</h1>
            <p className="mt-1 text-sm text-muted-foreground">Masukkan email akun pengurus Anda, kami kirim tautan reset password.</p>
          </div>
          <EmailResetForm redirectTo="/app/reset-password" />
          <p className="text-center text-sm">
            <a href="/app/login" className="text-primary hover:underline">Kembali ke halaman masuk</a>
          </p>
        </div>
      </div>
    </div>
  );
}
