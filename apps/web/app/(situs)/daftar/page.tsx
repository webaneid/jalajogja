import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { turnstileSiteKey } from "@/lib/turnstile.server";
import { AuthCard } from "@/components/situs/card";
import { RegisterForm } from "@/components/situs/auth-forms";

export const metadata: Metadata = { title: "Daftar", alternates: { canonical: "/daftar" } };

export default async function RegisterPage() {
  if ((await getCurrentSession())?.user) redirect("/mulai");
  return (
    <AuthCard title="Buat akun" description="Langkah pertama sebelum mendaftarkan organisasi.">
      <RegisterForm siteKey={turnstileSiteKey()} />
    </AuthCard>
  );
}
