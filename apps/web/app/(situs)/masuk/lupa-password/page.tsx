import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/situs/card";
import { EmailResetForm } from "@/components/auth/email-reset-form";

export const metadata: Metadata = { title: "Lupa kata sandi", robots: "noindex,nofollow" };

export default function ForgotPage() {
  return (
    <AuthCard title="Lupa kata sandi" description="Masukkan email akun Anda, kami kirim tautan untuk membuat yang baru.">
      <EmailResetForm redirectTo="/masuk/reset-password" />
      <p className="text-center text-sm"><Link href="/masuk" className="underline">Kembali ke halaman masuk</Link></p>
    </AuthCard>
  );
}
