import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/tenant";
import { AuthCard } from "@/components/situs/card";
import { VerifyEmail } from "@/components/situs/verify-email";

export const metadata: Metadata = { title: "Verifikasi email", robots: "noindex,nofollow", referrer: "no-referrer" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!(await getCurrentSession())?.user) {
    return (
      <AuthCard title="Verifikasi email" description="Masuk dulu, lalu buka lagi tautan di email Anda.">
        <a href="/masuk" className="btn btn-primary btn-md btn-full">Masuk</a>
      </AuthCard>
    );
  }
  if (!token) redirect("/mulai");
  return <AuthCard title="Verifikasi email"><div className="text-center"><VerifyEmail token={token} /></div></AuthCard>;
}
