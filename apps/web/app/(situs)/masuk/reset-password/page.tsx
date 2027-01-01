import type { Metadata } from "next";
import { AuthCard } from "@/components/situs/card";
import { NewPasswordForm } from "@/components/auth/new-password-form";

export const metadata: Metadata = { title: "Buat kata sandi baru", robots: "noindex,nofollow", referrer: "no-referrer" };

export default function ResetPage() {
  return (
    <AuthCard title="Buat kata sandi baru">
      <NewPasswordForm loginHref="/masuk" forgotHref="/masuk/lupa-password" />
    </AuthCard>
  );
}
